import { Query } from 'appwrite';
import { appwrite, DATABASE_ID, TABLES, callApi, errorMessage } from '../lib/appwriteClient';
import { getCurrentUser } from './auth';
import { getMenuItems, saveMenuItems } from './menu';

// Orders.
//
// With Appwrite configured:
//   - reading orders uses the "orders" table directly. Appwrite permissions
//     let customers read only their own orders, and admins read all of them;
//   - admins change status by updating the row (table permission: update for admins);
//   - placing and paying go through the "api" function, which checks stock,
//     computes totals from database prices and only lets customers pay their own orders.
// Without Appwrite, orders are kept in localStorage as before.
//
// Pages may pass either an order object or its id to payOrder / updateOrderStatus.

export const ORDER_STATUSES = [
  'Pending Payment',
  'Paid & Preparing',
  'Being Prepared',
  'Ready for Pickup',
  'Completed',
  'Canceled',
];

const CLOSED_STATUSES = ['Completed', 'Canceled'];
const OPEN_STATUSES = ORDER_STATUSES.filter((status) => !CLOSED_STATUSES.includes(status));

const PENDING_KEY = 'pending_orders';
const HISTORY_KEY = 'order_history';
const COUNTER_KEY = 'order_counter';

function formatDate(value) {
  const date = new Date(value);
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function parseItems(value) {
  try {
    const items = JSON.parse(value || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

// Orders are shown as "#<number>" in both modes. In Appwrite mode the number
// is the row's auto-incrementing $sequence and rowId is the real row ID.
function orderFromRow(row) {
  return {
    id: `#${row.$sequence}`,
    rowId: row.$id,
    date: formatDate(row.$createdAt),
    createdAt: row.$createdAt,
    items: parseItems(row.items),
    total: Number(row.total),
    status: row.status,
    customerName: row.customer_name,
    statusUpdatedAt: row.status_updated_at,
  };
}

function orderRef(order) {
  if (order && typeof order === 'object') {
    return appwrite ? order.rowId : order.id;
  }
  return order;
}

// ─── localStorage mode ───────────────────────────────────────

function readList(key) {
  try {
    const orders = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(orders) ? orders : [];
  } catch {
    return [];
  }
}

function writeList(key, orders) {
  localStorage.setItem(key, JSON.stringify(orders));
}

function placeOrderLocal(cartItems) {
  const menuItems = getMenuItems();
  const unavailableItem = cartItems.find((cartItem) => {
    const menuItem = menuItems.find((item) => item.id === cartItem.food.id);
    return !menuItem || menuItem.stock < cartItem.quantity;
  });

  if (unavailableItem) {
    return {
      success: false,
      message: `${unavailableItem.food.name} does not have enough stock. Please update your cart.`,
    };
  }

  saveMenuItems(menuItems.map((menuItem) => {
    const orderedItem = cartItems.find((cartItem) => cartItem.food.id === menuItem.id);
    return orderedItem ? { ...menuItem, stock: menuItem.stock - orderedItem.quantity } : menuItem;
  }));

  const nextOrderNumber = parseInt(localStorage.getItem(COUNTER_KEY) || '0', 10) + 1;
  localStorage.setItem(COUNTER_KEY, nextOrderNumber.toString());

  const now = new Date();
  const order = {
    id: `#${nextOrderNumber}`,
    date: formatDate(now),
    createdAt: now.toISOString(),
    items: cartItems,
    total: cartItems.reduce((sum, item) => sum + item.food.price * item.quantity, 0),
    status: 'Pending Payment',
    customerName: getCurrentUser()?.fullName || 'Guest',
  };

  writeList(PENDING_KEY, [order, ...readList(PENDING_KEY)]);
  return { success: true, order };
}

function payOrderLocal(orderId) {
  const pending = readList(PENDING_KEY);
  const target = pending.find((order) => order.id === orderId);
  if (!target || target.status !== 'Pending Payment') {
    return { success: false, message: 'That order cannot be paid.' };
  }

  const updated = { ...target, status: 'Paid & Preparing', statusUpdatedAt: new Date().toISOString() };
  writeList(PENDING_KEY, pending.map((order) => (order.id === orderId ? updated : order)));
  return { success: true, order: updated };
}

function allOrdersLocal() {
  const ordersById = new Map();
  readList(HISTORY_KEY).forEach((order) => ordersById.set(order.id, order));
  readList(PENDING_KEY).forEach((order) => ordersById.set(order.id, order));

  return Array.from(ordersById.values()).sort((a, b) =>
    new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime()
  );
}

function updateStatusLocal(orderId, status) {
  const order = allOrdersLocal().find((item) => item.id === orderId);
  if (!order) {
    return { success: false, message: 'That order could not be found. Refresh and try again.' };
  }

  const updatedOrder = { ...order, status, statusUpdatedAt: new Date().toISOString() };
  const pending = readList(PENDING_KEY);
  const history = readList(HISTORY_KEY);
  const isClosed = CLOSED_STATUSES.includes(status);

  const updatedPending = isClosed
    ? pending.filter((item) => item.id !== orderId)
    : pending.some((item) => item.id === orderId)
      ? pending.map((item) => (item.id === orderId ? updatedOrder : item))
      : [updatedOrder, ...pending];

  const updatedHistory = isClosed
    ? [updatedOrder, ...history.filter((item) => item.id !== orderId)]
    : history.filter((item) => item.id !== orderId);

  writeList(PENDING_KEY, updatedPending);
  writeList(HISTORY_KEY, updatedHistory);
  return { success: true, order: updatedOrder };
}

// ─── Public API ──────────────────────────────────────────────

async function listOrders(queries, fallbackMessage) {
  try {
    const result = await appwrite.db.listRows({
      databaseId: DATABASE_ID,
      tableId: TABLES.orders,
      queries: [...queries, Query.orderDesc('$createdAt'), Query.limit(200)],
    });
    return result.rows.map(orderFromRow);
  } catch (error) {
    throw new Error(errorMessage(error, fallbackMessage));
  }
}

function currentUserQuery() {
  const user = getCurrentUser();
  return Query.equal('user_id', user?.id || '');
}

export async function placeOrder(cartItems) {
  if (!cartItems || cartItems.length === 0) {
    return { success: false, message: 'Your cart is empty.' };
  }

  if (!appwrite) {
    return placeOrderLocal(cartItems);
  }

  try {
    const { row } = await callApi('placeOrder', { items: cartItems });
    return { success: true, order: orderFromRow(row) };
  } catch (error) {
    return { success: false, message: errorMessage(error, 'Could not place your order.') };
  }
}

export async function fetchPendingOrders() {
  if (!appwrite) {
    return readList(PENDING_KEY);
  }
  return listOrders([currentUserQuery(), Query.equal('status', OPEN_STATUSES)], 'Could not load your orders.');
}

export async function fetchOrderHistory() {
  if (!appwrite) {
    return readList(HISTORY_KEY);
  }
  return listOrders([currentUserQuery(), Query.equal('status', CLOSED_STATUSES)], 'Could not load your order history.');
}

// Admin view: every order.
export async function fetchAllOrders() {
  if (!appwrite) {
    return allOrdersLocal();
  }
  return listOrders([], 'Could not load orders.');
}

export async function payOrder(order) {
  if (!appwrite) {
    return payOrderLocal(orderRef(order));
  }

  try {
    const { row } = await callApi('payOrder', { orderId: orderRef(order) });
    return { success: true, order: orderFromRow(row) };
  } catch (error) {
    return { success: false, message: errorMessage(error, 'That order cannot be paid.') };
  }
}

export async function updateOrderStatus(order, status) {
  if (!ORDER_STATUSES.includes(status)) {
    return { success: false, message: 'Unknown order status.' };
  }

  if (!appwrite) {
    return updateStatusLocal(orderRef(order), status);
  }

  try {
    const row = await appwrite.db.updateRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.orders,
      rowId: orderRef(order),
      data: { status, status_updated_at: new Date().toISOString() },
    });
    return { success: true, order: orderFromRow(row) };
  } catch (error) {
    return { success: false, message: errorMessage(error, 'Could not update the order.') };
  }
}
