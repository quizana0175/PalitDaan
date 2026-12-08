// Business logic for the Palit Daan API function.
// Kept separate from main.js so it can be unit-tested with a fake database.

export const DATABASE_ID = 'palitdaan';
export const PROFILES = 'profiles';
export const MENU_ITEMS = 'menu_items';
export const ORDERS = 'orders';
export const ADMIN_TEAM = 'admins';

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const PROFILE_FIELDS = {
  name: 'full_name',
  firstName: 'first_name',
  lastName: 'last_name',
  address: 'address',
  mobile: 'mobile',
  dietaryPreferences: 'dietary_preferences',
};

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

// Same rules as src/utils/password.js (the browser checks first; this is the
// check that can't be skipped). Keep the two in sync.
const PASSWORD_RULES = [
  [(pw) => pw.length >= 8 && pw.length <= 64, '8–64 characters'],
  [(pw) => /[A-Z]/.test(pw), 'an uppercase letter (A–Z)'],
  [(pw) => /[a-z]/.test(pw), 'a lowercase letter (a–z)'],
  [(pw) => /[0-9]/.test(pw), 'a number (0–9)'],
  [(pw) => /[^A-Za-z0-9\s]/.test(pw), 'a symbol (e.g. ! @ # $ %)'],
  [(pw) => pw.length > 0 && !/\s/.test(pw), 'no spaces'],
];

export function validatePassword(password, idNumber) {
  const failed = PASSWORD_RULES.find(([test]) => !test(password));
  if (failed) {
    return `Password must have: ${failed[1]}.`;
  }
  if (idNumber && password.toLowerCase().includes(idNumber.toLowerCase())) {
    return 'Password must not contain your ID number.';
  }
  return null;
}

// ─── Public actions (no login needed) ────────────────────────

// Create the Appwrite user and their profile row.
export async function register({ db, users, ID, Permission, Role, Query }, body) {
  const idNumber = text(body.idNumber, 50);
  const email = text(body.email, 254).toLowerCase();
  const firstName = text(body.firstName, 100);
  const lastName = text(body.lastName, 100);
  const password = String(body.password ?? '');
  const fullName = `${firstName} ${lastName}`.trim();

  if (!idNumber || !email || !password || !fullName) {
    throw new ApiError('Please complete all required fields.');
  }
  const passwordError = validatePassword(password, idNumber);
  if (passwordError) {
    throw new ApiError(passwordError);
  }

  const taken = await db.listRows({
    databaseId: DATABASE_ID,
    tableId: PROFILES,
    queries: [Query.equal('id_number', idNumber), Query.limit(1)],
  });
  if (taken.rows.length > 0) {
    throw new ApiError('An account already exists with that student ID.', 409);
  }

  let user;
  try {
    user = await users.create({ userId: ID.unique(), email, password, name: fullName });
  } catch (err) {
    if (err.code === 409) {
      throw new ApiError('An account already exists with that email address.', 409);
    }
    if (err.code === 400) {
      throw new ApiError(err.message || 'Invalid email or password.');
    }
    throw err;
  }

  try {
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: PROFILES,
      rowId: user.$id,
      data: {
        id_number: idNumber,
        email,
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
      },
      permissions: [Permission.read(Role.user(user.$id))],
    });
  } catch (err) {
    // Don't leave a user without a profile (e.g. two sign-ups raced for one ID number).
    await users.delete({ userId: user.$id });
    if (err.code === 409) {
      throw new ApiError('An account already exists with that student ID.', 409);
    }
    throw err;
  }

  return { userId: user.$id };
}

// Find the login email for an ID number.
export async function emailForIdNumber({ db, Query }, body) {
  const idNumber = text(body.idNumber, 50);
  if (!idNumber) {
    throw new ApiError('Please enter your ID number.');
  }

  const result = await db.listRows({
    databaseId: DATABASE_ID,
    tableId: PROFILES,
    queries: [Query.equal('id_number', idNumber), Query.select(['email']), Query.limit(1)],
  });

  return { email: result.rows[0]?.email ?? null };
}

// ─── Actions for logged-in users ─────────────────────────────

// Check stock, deduct it and create the order in one transaction.
// Prices come from the database, not from the browser.
export async function placeOrder({ db, ID, Permission, Role }, body, userId) {
  const cart = Array.isArray(body.items) ? body.items : [];
  if (cart.length === 0) {
    throw new ApiError('Your cart is empty.');
  }
  if (cart.length > 30) {
    throw new ApiError('Too many items in one order.');
  }

  // Combine repeated items so stock is checked against the total quantity.
  const quantities = new Map();
  for (const item of cart) {
    const menuId = String(item?.food?.id ?? '');
    const quantity = Number(item?.quantity);
    if (!menuId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 100) {
      throw new ApiError('Invalid item in cart.');
    }
    quantities.set(menuId, (quantities.get(menuId) || 0) + quantity);
  }

  const menu = new Map();
  for (const menuId of quantities.keys()) {
    let row;
    try {
      row = await db.getRow({ databaseId: DATABASE_ID, tableId: MENU_ITEMS, rowId: menuId });
    } catch (err) {
      if (err.code === 404) {
        throw new ApiError('An item in your cart is no longer on the menu.', 409);
      }
      throw err;
    }
    if (row.stock < quantities.get(menuId)) {
      throw new ApiError(`${row.name} does not have enough stock. Please update your cart.`, 409);
    }
    menu.set(menuId, row);
  }

  const items = cart.map((item) => {
    const row = menu.get(String(item.food.id));
    return {
      id: item.id ?? null,
      food: { ...item.food, id: row.$id, name: row.name, price: row.price },
      comment: text(item.comment, 300),
      allergens: Array.isArray(item.allergens) ? item.allergens.map((a) => text(a, 30)).slice(0, 10) : [],
      quantity: Number(item.quantity),
    };
  });
  const total = Math.round(items.reduce((sum, item) => sum + item.food.price * item.quantity, 0) * 100) / 100;

  const profile = await db.getRow({ databaseId: DATABASE_ID, tableId: PROFILES, rowId: userId });

  const tx = await db.createTransaction();
  try {
    for (const [menuId, quantity] of quantities) {
      await db.decrementRowColumn({
        databaseId: DATABASE_ID,
        tableId: MENU_ITEMS,
        rowId: menuId,
        column: 'stock',
        value: quantity,
        transactionId: tx.$id,
      });
    }

    const orderId = ID.unique();
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: ORDERS,
      rowId: orderId,
      data: {
        user_id: userId,
        customer_name: profile.full_name,
        items: JSON.stringify(items),
        total,
        status: 'Pending Payment',
      },
      permissions: [Permission.read(Role.user(userId))],
      transactionId: tx.$id,
    });

    await db.updateTransaction({ transactionId: tx.$id, commit: true });
    return db.getRow({ databaseId: DATABASE_ID, tableId: ORDERS, rowId: orderId });
  } catch (err) {
    await db.updateTransaction({ transactionId: tx.$id, rollback: true }).catch(() => {});
    // 409: a row changed during the transaction; 400: stock would go below 0.
    if (err.code === 409 || err.code === 400) {
      throw new ApiError('Stock changed while placing your order. Please try again.', 409);
    }
    throw err;
  }
}

// Simulated payment: move the caller's own order to Paid & Preparing.
export async function payOrder({ db }, body, userId) {
  const orderId = text(body.orderId, 36);
  let order;
  try {
    order = await db.getRow({ databaseId: DATABASE_ID, tableId: ORDERS, rowId: orderId });
  } catch (err) {
    if (err.code === 404) {
      throw new ApiError('That order cannot be paid.', 404);
    }
    throw err;
  }

  if (order.user_id !== userId || order.status !== 'Pending Payment') {
    throw new ApiError('That order cannot be paid.', 403);
  }

  return db.updateRow({
    databaseId: DATABASE_ID,
    tableId: ORDERS,
    rowId: orderId,
    data: { status: 'Paid & Preparing', status_updated_at: new Date().toISOString() },
  });
}

// Update the caller's profile. ID number, email and role cannot be changed here.
export async function updateProfile({ db }, body, userId) {
  const data = {};
  for (const [field, column] of Object.entries(PROFILE_FIELDS)) {
    if (body[field] !== undefined) {
      data[column] = text(body[field], column === 'address' ? 300 : 100);
    }
  }
  if (Object.keys(data).length === 0) {
    throw new ApiError('Nothing to update.');
  }

  return db.updateRow({ databaseId: DATABASE_ID, tableId: PROFILES, rowId: userId, data });
}

export const PUBLIC_ACTIONS = { register, emailForIdNumber };
export const USER_ACTIONS = { placeOrder, payOrder, updateProfile };
