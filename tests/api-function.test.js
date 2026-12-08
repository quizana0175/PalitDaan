// Tests for the Appwrite Function business logic (appwrite/functions/api/src/handlers.js),
// using an in-memory fake of the Appwrite TablesDB and Users services.

import {
  register, emailForIdNumber, placeOrder, payOrder, updateProfile, ApiError,
} from '../appwrite/functions/api/src/handlers';

function appwriteError(message, code) {
  return Object.assign(new Error(message), { code });
}

function createFakeAppwrite() {
  const tables = { profiles: new Map(), menu_items: new Map(), orders: new Map() };
  const users = new Map();
  const transactions = new Map();
  let nextId = 1;
  let sequence = 0;

  const Query = {
    equal: (column, value) => ({ column, value }),
    limit: () => null,
    select: () => null,
  };

  function applyCreate({ tableId, rowId, data, permissions }) {
    const table = tables[tableId];
    if (table.has(rowId)) throw appwriteError('Row already exists', 409);
    if (tableId === 'profiles' && [...table.values()].some((r) => r.id_number === data.id_number)) {
      throw appwriteError('Unique index violated', 409);
    }
    const row = { $id: rowId, $createdAt: new Date().toISOString(), $permissions: permissions || [], ...data };
    if (tableId === 'orders') row.$sequence = String(++sequence);
    table.set(rowId, row);
    return { ...row };
  }

  function applyDecrement({ tableId, rowId, column, value }) {
    const row = tables[tableId].get(rowId);
    if (!row) throw appwriteError('Row not found', 404);
    if (row[column] - value < 0) throw appwriteError('Value below minimum', 400);
    row[column] -= value;
    return { ...row };
  }

  const db = {
    async listRows({ tableId, queries }) {
      const filters = queries.filter(Boolean);
      const rows = [...tables[tableId].values()].filter((row) =>
        filters.every((f) => row[f.column] === f.value));
      return { rows: rows.map((r) => ({ ...r })) };
    },
    async getRow({ tableId, rowId }) {
      const row = tables[tableId].get(rowId);
      if (!row) throw appwriteError('Row not found', 404);
      return { ...row };
    },
    async createRow(params) {
      if (params.transactionId) {
        transactions.get(params.transactionId).push(() => applyCreate(params));
        return {};
      }
      return applyCreate(params);
    },
    async updateRow({ tableId, rowId, data }) {
      const row = tables[tableId].get(rowId);
      if (!row) throw appwriteError('Row not found', 404);
      Object.assign(row, data);
      return { ...row };
    },
    async decrementRowColumn(params) {
      if (params.transactionId) {
        transactions.get(params.transactionId).push(() => applyDecrement(params));
        return {};
      }
      return applyDecrement(params);
    },
    async createTransaction() {
      const id = `tx${nextId++}`;
      transactions.set(id, []);
      return { $id: id };
    },
    async updateTransaction({ transactionId, commit, rollback }) {
      const ops = transactions.get(transactionId);
      transactions.delete(transactionId);
      if (rollback) return {};
      if (commit) {
        // All-or-nothing: snapshot and restore on failure.
        const snapshot = Object.fromEntries(Object.entries(tables).map(([k, t]) =>
          [k, new Map([...t].map(([id, r]) => [id, { ...r }]))]));
        try {
          ops.forEach((op) => op());
        } catch (err) {
          Object.entries(snapshot).forEach(([k, t]) => { tables[k] = t; });
          throw err;
        }
      }
      return {};
    },
  };

  const usersService = {
    async create({ userId, email, password, name }) {
      if ([...users.values()].some((u) => u.email === email)) throw appwriteError('User already exists', 409);
      const user = { $id: userId, email, password, name };
      users.set(userId, user);
      return user;
    },
    async delete({ userId }) {
      users.delete(userId);
      return {};
    },
  };

  const deps = {
    db,
    users: usersService,
    ID: { unique: () => `id${nextId++}` },
    Permission: { read: (role) => `read("${role}")` },
    Role: { user: (id) => `user:${id}` },
    Query,
  };

  return { deps, tables, users };
}

const signup = {
  idNumber: '21-0001', email: 'Test@Example.com', firstName: 'Test', lastName: 'User', password: 'Secret#123',
};

let fake;
let menu;

beforeEach(() => {
  fake = createFakeAppwrite();
  menu = {
    burger: { $id: 'burger', name: 'Burger', price: 85, stock: 3 },
    shake: { $id: 'shake', name: 'Shake', price: 65, stock: 1 },
  };
  Object.values(menu).forEach((row) => fake.tables.menu_items.set(row.$id, { ...row }));
});

async function registerCustomer(overrides = {}) {
  const { userId } = await register(fake.deps, { ...signup, ...overrides });
  return userId;
}

describe('register', () => {
  test('creates the user and a profile only that user can read', async () => {
    const userId = await registerCustomer();
    const profile = fake.tables.profiles.get(userId);

    expect(fake.users.get(userId).email).toBe('test@example.com');
    expect(profile).toMatchObject({ id_number: '21-0001', full_name: 'Test User', email: 'test@example.com' });
    expect(profile.$permissions).toEqual([`read("user:${userId}")`]);
  });

  test('rejects a taken ID number', async () => {
    await registerCustomer();
    await expect(registerCustomer({ email: 'other@example.com' })).rejects.toThrow('student ID');
  });

  test('rejects a taken email', async () => {
    await registerCustomer();
    await expect(registerCustomer({ idNumber: '21-0002' })).rejects.toThrow('email address');
  });

  test('enforces password rules on the server', async () => {
    await expect(registerCustomer({ password: 'Ab#1' })).rejects.toThrow('8–64 characters');
    await expect(registerCustomer({ password: 'secret#123' })).rejects.toThrow('uppercase');
    await expect(registerCustomer({ password: 'Secret1234' })).rejects.toThrow('symbol');
    await expect(registerCustomer({ password: 'Aa#21-0001' })).rejects.toThrow('ID number');
  });

  test('rejects missing fields', async () => {
    await expect(registerCustomer({ firstName: '', lastName: '' })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('emailForIdNumber', () => {
  test('finds the email for a registered ID number', async () => {
    await registerCustomer();
    expect(await emailForIdNumber(fake.deps, { idNumber: ' 21-0001 ' })).toEqual({ email: 'test@example.com' });
  });

  test('returns null for an unknown ID number', async () => {
    expect(await emailForIdNumber(fake.deps, { idNumber: 'nobody' })).toEqual({ email: null });
  });
});

describe('placeOrder', () => {
  const cartItem = (id, quantity, extra = {}) => ({ food: { id, name: 'hacked', price: 0.01 }, quantity, ...extra });

  test('uses database prices, deducts stock and lets only the customer read the order', async () => {
    const userId = await registerCustomer();

    const order = await placeOrder(fake.deps, {
      items: [cartItem('burger', 2, { comment: 'no onions', allergens: ['Dairy'] }), cartItem('shake', 1)],
    }, userId);

    expect(order.total).toBe(235);
    expect(order.status).toBe('Pending Payment');
    expect(order.customer_name).toBe('Test User');
    expect(order.$permissions).toEqual([`read("user:${userId}")`]);
    const items = JSON.parse(order.items);
    expect(items[0].food).toMatchObject({ id: 'burger', name: 'Burger', price: 85 });
    expect(items[0].comment).toBe('no onions');
    expect(fake.tables.menu_items.get('burger').stock).toBe(1);
    expect(fake.tables.menu_items.get('shake').stock).toBe(0);
  });

  test('checks stock against the combined quantity of repeated items', async () => {
    const userId = await registerCustomer();
    await expect(placeOrder(fake.deps, { items: [cartItem('burger', 2), cartItem('burger', 2)] }, userId))
      .rejects.toThrow('Burger does not have enough stock');
    expect(fake.tables.menu_items.get('burger').stock).toBe(3);
    expect(fake.tables.orders.size).toBe(0);
  });

  test('rolls back if stock changes before the transaction commits', async () => {
    const userId = await registerCustomer();
    const realCreate = fake.deps.db.createTransaction;
    fake.deps.db.createTransaction = async () => {
      // Someone else buys the last shake after our stock check.
      fake.tables.menu_items.get('shake').stock = 0;
      return realCreate();
    };

    await expect(placeOrder(fake.deps, { items: [cartItem('burger', 1), cartItem('shake', 1)] }, userId))
      .rejects.toThrow('Stock changed while placing your order');
    expect(fake.tables.menu_items.get('burger').stock).toBe(3);
    expect(fake.tables.orders.size).toBe(0);
  });

  test('rejects unknown items and bad quantities', async () => {
    const userId = await registerCustomer();
    await expect(placeOrder(fake.deps, { items: [cartItem('ghost', 1)] }, userId)).rejects.toThrow('no longer on the menu');
    await expect(placeOrder(fake.deps, { items: [cartItem('burger', 0)] }, userId)).rejects.toThrow('Invalid item');
    await expect(placeOrder(fake.deps, { items: [cartItem('burger', 1.5)] }, userId)).rejects.toThrow('Invalid item');
    await expect(placeOrder(fake.deps, { items: [] }, userId)).rejects.toThrow('empty');
  });
});

describe('payOrder', () => {
  test('owner can pay once; others cannot', async () => {
    const owner = await registerCustomer();
    const other = await registerCustomer({ idNumber: '21-0002', email: 'other@example.com' });
    const order = await placeOrder(fake.deps, { items: [{ food: { id: 'burger' }, quantity: 1 }] }, owner);

    await expect(payOrder(fake.deps, { orderId: order.$id }, other)).rejects.toThrow('cannot be paid');

    const paid = await payOrder(fake.deps, { orderId: order.$id }, owner);
    expect(paid.status).toBe('Paid & Preparing');

    await expect(payOrder(fake.deps, { orderId: order.$id }, owner)).rejects.toThrow('cannot be paid');
  });

  test('unknown orders cannot be paid', async () => {
    const owner = await registerCustomer();
    await expect(payOrder(fake.deps, { orderId: 'nope' }, owner)).rejects.toThrow('cannot be paid');
  });
});

describe('updateProfile', () => {
  test('updates allowed fields only', async () => {
    const userId = await registerCustomer();

    const row = await updateProfile(fake.deps, {
      name: 'New Name', mobile: '0917', id_number: 'hacked', idNumber: 'hacked', email: 'x@y.z',
    }, userId);

    expect(row).toMatchObject({ full_name: 'New Name', mobile: '0917', id_number: '21-0001', email: 'test@example.com' });
  });

  test('rejects an empty update', async () => {
    const userId = await registerCustomer();
    await expect(updateProfile(fake.deps, {}, userId)).rejects.toThrow('Nothing to update');
  });
});
