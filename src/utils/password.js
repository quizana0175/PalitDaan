// Password rules for new accounts. Used by the sign-up form (live checklist)
// and by registerUser. The Appwrite api function checks the same rules again
// on the server (appwrite/functions/api/src/handlers.js); keep them in sync.

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

export const PASSWORD_RULES = [
  {
    id: 'length',
    label: `${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters`,
    test: (pw) => pw.length >= PASSWORD_MIN_LENGTH && pw.length <= PASSWORD_MAX_LENGTH,
  },
  { id: 'upper', label: 'An uppercase letter (A–Z)', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'A lowercase letter (a–z)', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'A number (0–9)', test: (pw) => /[0-9]/.test(pw) },
  { id: 'symbol', label: 'A symbol (e.g. ! @ # $ %)', test: (pw) => /[^A-Za-z0-9\s]/.test(pw) },
  { id: 'spaces', label: 'No spaces', test: (pw) => pw.length > 0 && !/\s/.test(pw) },
];

// Returns one entry per rule: { id, label, met }.
export function checkPassword(password = '') {
  return PASSWORD_RULES.map((rule) => ({ id: rule.id, label: rule.label, met: rule.test(password) }));
}

// Returns an error message for the first rule that fails, or null if the
// password is acceptable. `confirmPassword` is optional.
export function validatePassword(password = '', { confirmPassword, idNumber } = {}) {
  const failed = PASSWORD_RULES.find((rule) => !rule.test(password));
  if (failed) {
    return `Password must have: ${failed.label.charAt(0).toLowerCase()}${failed.label.slice(1)}.`;
  }

  if (idNumber && password.toLowerCase().includes(String(idNumber).trim().toLowerCase())) {
    return 'Password must not contain your ID number.';
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return 'Passwords do not match.';
  }

  return null;
}
