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
  password: 'secret1',
  confirmPassword: 'secret1',
};

beforeEach(() => {
  localStorage.clear();
});

describe('registerUser (AUTH-01)', () => {
  test('creates a customer account with a normalised email', () => {
    const result = registerUser(validUser);
    expect(result.success).toBe(true);
    expect(result.user.role).toBe('customer');
    expect(result.user.email).toBe('tester@example.com');
    expect(result.user.fullName).toBe('Test User');
  });

  test('rejects missing required fields', () => {
    const result = registerUser({ ...validUser, email: '' });
    expect(result.success).toBe(false);
  });

  test('rejects mismatched passwords', () => {
    const result = registerUser({ ...validUser, confirmPassword: 'other1' });
    expect(result).toEqual({ success: false, message: 'Passwords do not match.' });
  });

  test('rejects passwords shorter than 6 characters', () => {
    const result = registerUser({ ...validUser, password: '12345', confirmPassword: '12345' });
    expect(result.success).toBe(false);
  });

  test('rejects duplicate ID numbers and emails', () => {
    registerUser(validUser);
    expect(registerUser({ ...validUser, email: 'new@example.com' }).success).toBe(false);
    expect(registerUser({ ...validUser, idNumber: '99-9999-999' }).success).toBe(false);
  });

  test('seeds the demo admin account', () => {
    registerUser(validUser);
    const admin = getStoredUsers().find((u) => u.idNumber === 'admin');
    expect(admin.role).toBe('admin');
  });
});

describe('loginUser / logoutUser (AUTH-02, AUTH-03)', () => {
  test('logs in with valid credentials and stores the session', () => {
    registerUser(validUser);
    const result = loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    expect(result.success).toBe(true);
    expect(getCurrentUser().idNumber).toBe(validUser.idNumber);
  });

  test('rejects an unknown ID number', () => {
    const result = loginUser({ idNumber: 'nobody', password: 'whatever' });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  test('rejects a wrong password', () => {
    registerUser(validUser);
    const result = loginUser({ idNumber: validUser.idNumber, password: 'wrong-password' });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/incorrect password/i);
    expect(getCurrentUser()).toBeNull();
  });

  test('logout clears the session', () => {
    registerUser(validUser);
    loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    logoutUser();
    expect(getCurrentUser()).toBeNull();
  });
});

describe('updateCurrentUser (PROF-02)', () => {
  test('updates the profile but keeps the ID number', () => {
    registerUser(validUser);
    loginUser({ idNumber: validUser.idNumber, password: validUser.password });
    const result = updateCurrentUser({ name: 'Renamed User', idNumber: 'hacked' });
    expect(result.success).toBe(true);
    expect(result.user.fullName).toBe('Renamed User');
    expect(result.user.idNumber).toBe(validUser.idNumber);
  });

  test('fails when nobody is logged in', () => {
    expect(updateCurrentUser({ name: 'X' }).success).toBe(false);
  });
});
