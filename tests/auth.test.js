import {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  getStoredUsers,
  updateCurrentUser,
} from '../src/utils/auth';

const validUser = {
  idNumber: '21-0001-001',
  email: 'Tester@Example.com',
  firstName: 'Test',
  lastName: 'User',
  password: 'Secret#123',
  confirmPassword: 'Secret#123',
};

beforeEach(() => {
  localStorage.clear();
});

describe('registerUser (AUTH-01)', () => {
  test('creates a customer account with a normalised email', async () => {
    const result = await registerUser(validUser);
    expect(result.success).toBe(true);
    expect(result.user.role).toBe('customer');
    expect(result.user.email).toBe('tester@example.com');
    expect(result.user.fullName).toBe('Test User');
  });

  test('rejects missing required fields', async () => {
    const result = await registerUser({ ...validUser, email: '' });
    expect(result.success).toBe(false);
  });

  test('rejects mismatched passwords', async () => {
    const result = await registerUser({ ...validUser, confirmPassword: 'other1' });
    expect(result).toEqual({ success: false, message: 'Passwords do not match.' });
  });

  test.each([
    ['too short', 'Ab#1'],
    ['no uppercase', 'secret#123'],
    ['no lowercase', 'SECRET#123'],
    ['no number', 'Secret#abc'],
    ['no symbol', 'Secret1234'],
    ['a space', 'Secret #123'],
    ['too long', `Aa#1${'x'.repeat(61)}`],
  ])('rejects a password with %s', async (_, password) => {
    const result = await registerUser({ ...validUser, password, confirmPassword: password });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/password must/i);
  });

  test('rejects a password containing the ID number', async () => {
    const password = 'Aa#21-0001-001';
    const result = await registerUser({ ...validUser, password, confirmPassword: password });
    expect(result).toEqual({ success: false, message: 'Password must not contain your ID number.' });
  });

  test('rejects duplicate ID numbers and emails', async () => {
    await registerUser(validUser);
    expect((await registerUser({ ...validUser, email: 'new@example.com' })).success).toBe(false);
    expect((await registerUser({ ...validUser, idNumber: '99-9999-999' })).success).toBe(false);
  });

  test('seeds the demo admin account', async () => {
    await registerUser(validUser);
    const admin = getStoredUsers().find((u) => u.idNumber === 'admin');
    expect(admin.role).toBe('admin');
  });
});

describe('loginUser / logoutUser (AUTH-02, AUTH-03)', () => {
  test('logs in with valid credentials and stores the session', async () => {
    await registerUser(validUser);
    const result = await loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    expect(result.success).toBe(true);
    expect(getCurrentUser().idNumber).toBe(validUser.idNumber);
  });

  test('rejects an unknown ID number', async () => {
    const result = await loginUser({ idNumber: 'nobody', password: 'whatever' });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  test('rejects a wrong password', async () => {
    await registerUser(validUser);
    const result = await loginUser({ idNumber: validUser.idNumber, password: 'wrong-password' });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/incorrect password/i);
    expect(getCurrentUser()).toBeNull();
  });

  test('logout clears the session', async () => {
    await registerUser(validUser);
    await loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    await logoutUser();
    expect(getCurrentUser()).toBeNull();
  });
});

describe('updateCurrentUser (PROF-02)', () => {
  test('updates the profile but keeps the ID number', async () => {
    await registerUser(validUser);
    await loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    const result = await updateCurrentUser({ name: 'Renamed User', idNumber: 'hacked' });
    expect(result.success).toBe(true);
    expect(result.user.fullName).toBe('Renamed User');
    expect(result.user.idNumber).toBe(validUser.idNumber);
  });

  test('fails when nobody is logged in', async () => {
    expect((await updateCurrentUser({ name: 'X' })).success).toBe(false);
  });
});
