// Appwrite mode: checks that the data layer makes the right Appwrite calls.
// The Appwrite client is replaced with a mock, so no network or project is needed.

jest.mock('../src/lib/appwriteClient', () => ({
  appwrite: {
    account: {
      get: jest.fn(),
      createEmailPasswordSession: jest.fn(),
      deleteSession: jest.fn(() => Promise.resolve({})),
    },
    db: {
      getRow: jest.fn(),
      listRows: jest.fn(),
      createRow: jest.fn(),
      updateRow: jest.fn(),
      incrementRowColumn: jest.fn(),
    },
    teams: { list: jest.fn() },
  },
  callApi: jest.fn(),
  isAppwriteEnabled: () => true,
  DATABASE_ID: 'palitdaan',
  TABLES: { profiles: 'profiles', menuItems: 'menu_items', orders: 'orders' },
  ADMIN_TEAM: 'admins',
  errorMessage: (error, fallback) => (error && error.message) || fallback,
}));

/* eslint-disable import/first */
import { Query } from 'appwrite';
import { appwrite, callApi } from '../src/lib/appwriteClient';
import { registerUser, loginUser, logoutUser, getCurrentUser, updateCurrentUser } from '../src/utils/auth';
import { fetchMenuItems, addMenuItem, restockMenuItem } from '../src/utils/menu';
import { placeOrder, payOrder, fetchPendingOrders, fetchAllOrders, updateOrderStatus } from '../src/utils/orders';
/* eslint-enable import/first */

const profileRow = {
  $id: 'user-1',
  $createdAt: '2026-01-01T00:00:00.000+00:00',
  id_number: '21-0001',
  email: 'test@example.com',
  first_name: 'Test',
  last_name: 'User',
  full_name: 'Test User',
};

const orderRow = {
  $id: 'order-row-1',
  $sequence: '7',
  $createdAt: '2026-01-01T08:00:00.000+00:00',
  user_id: 'user-1',
  items: JSON.stringify([{ food: { id: 'm1', name: 'Burger', price: 85 }, quantity: 2, comment: '', allergens: [] }]),
  total: 170,
  status: 'Pending Payment',
  customer_name: 'Test User',
  status_updated_at: null,
};

const validSignup = {
  idNumber: '21-0001', email: 'Test@Example.com', firstName: 'Test', lastName: 'User',
  password: 'Secret#123', confirmPassword: 'Secret#123',
};

function logInAs(user) {
  localStorage.setItem('palitdaan_current_user', JSON.stringify(user));
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  appwrite.account.deleteSession.mockResolvedValue({});
});

describe('auth via Appwrite', () => {
  test('registers through the api function', async () => {
    callApi.mockResolvedValueOnce({ ok: true, userId: 'user-1' });

    const result = await registerUser(validSignup);

    expect(result.success).toBe(true);
    expect(callApi).toHaveBeenCalledWith('register', {
      idNumber: '21-0001', email: 'test@example.com', firstName: 'Test', lastName: 'User', password: 'Secret#123',
    });
  });

  test('checks password rules before calling the server', async () => {
    const result = await registerUser({ ...validSignup, password: 'weakpassword', confirmPassword: 'weakpassword' });
    expect(result.success).toBe(false);
    expect(callApi).not.toHaveBeenCalled();
  });

  test('shows the server message when the ID number is taken', async () => {
    callApi.mockRejectedValueOnce(new Error('An account already exists with that student ID.'));
    const result = await registerUser(validSignup);
    expect(result).toEqual({ success: false, message: 'An account already exists with that student ID.' });
  });

  test('logs in by ID number and detects admins from team membership', async () => {
    callApi.mockResolvedValueOnce({ ok: true, email: 'test@example.com' });
    appwrite.account.createEmailPasswordSession.mockResolvedValueOnce({});
    appwrite.account.get.mockResolvedValueOnce({ $id: 'user-1', email: 'test@example.com' });
    appwrite.db.getRow.mockResolvedValueOnce(profileRow);
    appwrite.teams.list.mockResolvedValueOnce({ teams: [{ $id: 'admins' }] });

    const result = await loginUser({ idNumber: '21-0001', password: 'Secret#123' });

    expect(result.success).toBe(true);
    expect(callApi).toHaveBeenCalledWith('emailForIdNumber', { idNumber: '21-0001' });
    expect(appwrite.account.createEmailPasswordSession).toHaveBeenCalledWith({ email: 'test@example.com', password: 'Secret#123' });
    expect(appwrite.db.getRow).toHaveBeenCalledWith({ databaseId: 'palitdaan', tableId: 'profiles', rowId: 'user-1' });
    expect(getCurrentUser()).toMatchObject({ id: 'user-1', idNumber: '21-0001', fullName: 'Test User', role: 'admin' });
  });

  test('customers are not admins', async () => {
    callApi.mockResolvedValueOnce({ ok: true, email: 'test@example.com' });
    appwrite.account.createEmailPasswordSession.mockResolvedValueOnce({});
    appwrite.account.get.mockResolvedValueOnce({ $id: 'user-1', email: 'test@example.com' });
    appwrite.db.getRow.mockResolvedValueOnce(profileRow);
    appwrite.teams.list.mockResolvedValueOnce({ teams: [] });

    const result = await loginUser({ idNumber: '21-0001', password: 'Secret#123' });
    expect(result.user.role).toBe('customer');
  });

  test('reports an unknown ID number', async () => {
    callApi.mockResolvedValueOnce({ ok: true, email: null });
    const result = await loginUser({ idNumber: 'nobody', password: 'Secret#123' });
    expect(result.message).toMatch(/not found/i);
    expect(appwrite.account.createEmailPasswordSession).not.toHaveBeenCalled();
  });

  test('reports a wrong password', async () => {
    callApi.mockResolvedValueOnce({ ok: true, email: 'test@example.com' });
    appwrite.account.createEmailPasswordSession.mockRejectedValueOnce(Object.assign(new Error('Invalid credentials'), { code: 401 }));
    const result = await loginUser({ idNumber: '21-0001', password: 'wrong-pass' });
    expect(result.message).toMatch(/incorrect password/i);
  });

  test('logout deletes the current session and clears the cache', async () => {
    logInAs({ id: 'user-1' });
    await logoutUser();
    expect(appwrite.account.deleteSession).toHaveBeenCalledWith({ sessionId: 'current' });
    expect(getCurrentUser()).toBeNull();
  });

  test('profile updates go through the api function', async () => {
    logInAs({ id: 'user-1', email: 'test@example.com', role: 'customer' });
    callApi.mockResolvedValueOnce({ ok: true, row: { ...profileRow, mobile: '0917' } });

    const result = await updateCurrentUser({ name: 'Test User', mobile: '0917', studentId: 'ignored' });

    expect(callApi).toHaveBeenCalledWith('updateProfile', { name: 'Test User', mobile: '0917' });
    expect(result.user.mobile).toBe('0917');
  });
});

describe('menu via Appwrite', () => {
  test('lists menu_items rows', async () => {
    appwrite.db.listRows.mockResolvedValueOnce({
      rows: [{ $id: 'm1', name: 'Burger', description: 'Yum', price: 85, image: null, stock: 3 }],
    });

    const items = await fetchMenuItems();

    expect(appwrite.db.listRows).toHaveBeenCalledWith(expect.objectContaining({ databaseId: 'palitdaan', tableId: 'menu_items' }));
    expect(items[0]).toMatchObject({ id: 'm1', name: 'Burger', price: 85, stock: 3 });
    expect(items[0].image).toBeTruthy();
  });

  test('adds a menu item as a new row', async () => {
    appwrite.db.createRow.mockImplementationOnce(({ rowId, data }) => Promise.resolve({ $id: rowId, ...data }));
    const item = await addMenuItem({ name: 'Lumpia', description: 'Rolls', price: 20, stock: 5, image: '' });
    expect(appwrite.db.createRow.mock.calls[0][0].data).toEqual({ name: 'Lumpia', description: 'Rolls', price: 20, stock: 5, image: null });
    expect(item.name).toBe('Lumpia');
  });

  test('restocks with an atomic increment', async () => {
    appwrite.db.incrementRowColumn.mockResolvedValueOnce({ $id: 'm1', name: 'Burger', price: 85, stock: 8 });
    const item = await restockMenuItem('m1', 5);
    expect(appwrite.db.incrementRowColumn).toHaveBeenCalledWith({
      databaseId: 'palitdaan', tableId: 'menu_items', rowId: 'm1', column: 'stock', value: 5,
    });
    expect(item.stock).toBe(8);
  });

  test('surfaces permission errors', async () => {
    appwrite.db.listRows.mockRejectedValueOnce(new Error('The current user is not authorized'));
    await expect(fetchMenuItems()).rejects.toThrow('not authorized');
  });
});

describe('orders via Appwrite', () => {
  test('places an order through the api function', async () => {
    callApi.mockResolvedValueOnce({ ok: true, row: orderRow });
    const cart = JSON.parse(orderRow.items);

    const result = await placeOrder(cart);

    expect(callApi).toHaveBeenCalledWith('placeOrder', { items: cart });
    expect(result.order).toMatchObject({ id: '#7', rowId: 'order-row-1', total: 170, status: 'Pending Payment' });
    expect(result.order.items[0].food.name).toBe('Burger');
  });

  test('shows the server message when stock runs out', async () => {
    callApi.mockRejectedValueOnce(new Error('Burger does not have enough stock. Please update your cart.'));
    const result = await placeOrder(JSON.parse(orderRow.items));
    expect(result).toEqual({ success: false, message: 'Burger does not have enough stock. Please update your cart.' });
  });

  test('pays using the row ID, not the display number', async () => {
    callApi.mockResolvedValueOnce({ ok: true, row: { ...orderRow, status: 'Paid & Preparing' } });
    const result = await payOrder({ id: '#7', rowId: 'order-row-1' });
    expect(callApi).toHaveBeenCalledWith('payOrder', { orderId: 'order-row-1' });
    expect(result.order.status).toBe('Paid & Preparing');
  });

  test("lists only the current customer's open orders", async () => {
    logInAs({ id: 'user-1' });
    appwrite.db.listRows.mockResolvedValueOnce({ rows: [orderRow] });

    const orders = await fetchPendingOrders();

    const { queries } = appwrite.db.listRows.mock.calls[0][0];
    expect(queries).toContain(Query.equal('user_id', 'user-1'));
    expect(queries).toContain(Query.equal('status', ['Pending Payment', 'Paid & Preparing', 'Being Prepared', 'Ready for Pickup']));
    expect(orders[0].id).toBe('#7');
  });

  test('admin list has no user filter', async () => {
    appwrite.db.listRows.mockResolvedValueOnce({ rows: [orderRow] });
    await fetchAllOrders();
    const { queries } = appwrite.db.listRows.mock.calls[0][0];
    expect(queries.some((q) => q.includes('user_id'))).toBe(false);
  });

  test('admin status change updates the order row', async () => {
    appwrite.db.updateRow.mockResolvedValueOnce({ ...orderRow, status: 'Ready for Pickup' });

    const result = await updateOrderStatus({ id: '#7', rowId: 'order-row-1' }, 'Ready for Pickup');

    const call = appwrite.db.updateRow.mock.calls[0][0];
    expect(call).toMatchObject({ tableId: 'orders', rowId: 'order-row-1', data: { status: 'Ready for Pickup' } });
    expect(result.success).toBe(true);
  });
});
