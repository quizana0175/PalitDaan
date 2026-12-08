// Order logic in localStorage mode (no Appwrite environment variables set).
import {
  placeOrder,
  fetchPendingOrders,
  fetchOrderHistory,
  fetchAllOrders,
  payOrder,
  updateOrderStatus,
} from '../src/utils/orders';
import { getMenuItems, saveMenuItems, addMenuItem, restockMenuItem, fetchMenuItems } from '../src/utils/menu';

const burger = { id: 1, name: 'Burger', price: 85, stock: 3, description: '', image: 'x' };
const shake = { id: 2, name: 'Shake', price: 65, stock: 1, description: '', image: 'x' };

function cartItem(food, quantity) {
  return { id: Date.now() + food.id, food, comment: '', allergens: [], quantity };
}

beforeEach(() => {
  localStorage.clear();
  saveMenuItems([burger, shake]);
});

describe('placeOrder (CART-03)', () => {
  test('creates a pending order and deducts stock', async () => {
    const result = await placeOrder([cartItem(burger, 2), cartItem(shake, 1)]);

    expect(result.success).toBe(true);
    expect(result.order).toMatchObject({ id: '#1', status: 'Pending Payment', total: 235 });
    expect(getMenuItems().map((item) => item.stock)).toEqual([1, 0]);
    expect(await fetchPendingOrders()).toHaveLength(1);
  });

  test('numbers orders sequentially', async () => {
    await placeOrder([cartItem(burger, 1)]);
    const second = await placeOrder([cartItem(burger, 1)]);
    expect(second.order.id).toBe('#2');
  });

  test('rejects an order when stock is too low and changes nothing', async () => {
    const result = await placeOrder([cartItem(shake, 2)]);

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/Shake does not have enough stock/);
    expect(getMenuItems().map((item) => item.stock)).toEqual([3, 1]);
    expect(await fetchPendingOrders()).toHaveLength(0);
  });

  test('rejects an empty cart', async () => {
    expect((await placeOrder([])).success).toBe(false);
  });
});

describe('payOrder (ORD-01)', () => {
  test('moves a pending order to Paid & Preparing', async () => {
    const { order } = await placeOrder([cartItem(burger, 1)]);
    const result = await payOrder(order.id);

    expect(result.success).toBe(true);
    expect((await fetchPendingOrders())[0].status).toBe('Paid & Preparing');
  });

  test('cannot pay the same order twice', async () => {
    const { order } = await placeOrder([cartItem(burger, 1)]);
    await payOrder(order.id);
    expect((await payOrder(order.id)).success).toBe(false);
  });
});

describe('updateOrderStatus (ORD-02)', () => {
  test('moves completed orders from pending to history', async () => {
    const { order } = await placeOrder([cartItem(burger, 1)]);
    const result = await updateOrderStatus(order.id, 'Completed');

    expect(result.success).toBe(true);
    expect(await fetchPendingOrders()).toHaveLength(0);
    expect((await fetchOrderHistory())[0]).toMatchObject({ id: order.id, status: 'Completed' });
    expect(await fetchAllOrders()).toHaveLength(1);
  });

  test('rejects unknown statuses', async () => {
    const { order } = await placeOrder([cartItem(burger, 1)]);
    expect((await updateOrderStatus(order.id, 'Lost')).success).toBe(false);
  });
});

describe('menu management (MENU-02, MENU-03)', () => {
  test('adds a menu item', async () => {
    const item = await addMenuItem({ name: 'Lumpia', description: 'Spring rolls', price: 20, stock: 5, image: '' });
    expect(item.name).toBe('Lumpia');
    expect(await fetchMenuItems()).toHaveLength(3);
  });

  test('restocks an item', async () => {
    const updated = await restockMenuItem(2, 4);
    expect(updated.stock).toBe(5);
    expect(getMenuItems()[1].stock).toBe(5);
  });
});
