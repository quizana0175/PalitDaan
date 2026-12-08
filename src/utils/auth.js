import { appwrite, ADMIN_TEAM, DATABASE_ID, TABLES, callApi, errorMessage } from '../lib/appwriteClient';

// Accounts and sessions.
//
// With Appwrite configured (see .env.example) accounts live in Appwrite Auth,
// passwords are hashed by Appwrite, profiles are rows in the "profiles" table,
// and admins are members of the "admins" team. Without it, accounts are kept
// in localStorage for offline demos.
//
// In both modes the logged-in user's profile is cached in localStorage under
// SESSION_KEY so components can read it synchronously with getCurrentUser().
// The cache only drives the UI: in Appwrite mode the server enforces access.

const USERS_KEY = 'palitdaan_users';
const SESSION_KEY = 'palitdaan_current_user';

// ─── Session cache ───────────────────────────────────────────

function getCurrentUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setCurrentUser(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem(SESSION_KEY);
}

// ─── Shared validation ───────────────────────────────────────

function normaliseRegistration({ idNumber, email, firstName, lastName, password, studentId, name, confirmPassword }) {
  const profileId = (idNumber || studentId || '').trim();
  const profileEmail = (email || '').trim().toLowerCase();
  const fullName = (name || `${firstName || ''} ${lastName || ''}`).trim();

  if (!profileId || !profileEmail || !password || !fullName) {
    return { error: 'Please complete all required fields.' };
  }

  if (confirmPassword && password !== confirmPassword) {
    return { error: 'Passwords do not match.' };
  }

  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  return {
    profileId,
    profileEmail,
    fullName,
    firstName: firstName || (name ? fullName : ''),
    lastName: lastName || '',
    password,
  };
}

// ─── localStorage mode ───────────────────────────────────────

function getStoredUsers() {
  const raw = localStorage.getItem(USERS_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function ensureDefaultUser() {
  let users = getStoredUsers();
  if (users.length === 0) {
    users = [
      {
        idNumber: '2021001',
        studentId: '2021001',
        email: 'student@cit.edu',
        firstName: 'Juan',
        lastName: 'Dela Cruz',
        fullName: 'Juan Dela Cruz',
        password: 'password123',
        createdAt: new Date().toISOString(),
      },
    ];
  }

  const adminUser = users.find((user) => user.idNumber === 'admin');
  if (!adminUser) {
    users.push({
      idNumber: 'admin',
      studentId: 'admin',
      email: 'admin@palitdaan.local',
      firstName: 'PalitDaan',
      lastName: 'Admin',
      fullName: 'PalitDaan Admin',
      password: 'admin123',
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
  } else {
    adminUser.role = 'admin';
  }

  saveUsers(users);
  return users;
}

function registerLocal(fields) {
  const users = ensureDefaultUser();
  const duplicateId = users.some((user) => user.idNumber === fields.profileId || user.studentId === fields.profileId);
  const duplicateEmail = users.some((user) => user.email.toLowerCase() === fields.profileEmail);

  if (duplicateId) {
    return { success: false, message: 'An account already exists with that student ID.' };
  }

  if (duplicateEmail) {
    return { success: false, message: 'An account already exists with that email address.' };
  }

  const newUser = {
    idNumber: fields.profileId,
    studentId: fields.profileId,
    email: fields.profileEmail,
    firstName: fields.firstName,
    lastName: fields.lastName,
    fullName: fields.fullName,
    password: fields.password,
    role: 'customer',
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveUsers(users);

  return { success: true, user: newUser };
}

function loginLocal(profileId, password) {
  const users = ensureDefaultUser();
  const user = users.find((u) => u.idNumber === profileId || u.studentId === profileId);

  if (!user) {
    return { success: false, message: 'Student ID not found. Please register first.' };
  }

  if (user.password !== password) {
    return { success: false, message: 'Incorrect password. Please try again.' };
  }

  setCurrentUser(user);
  return { success: true, user };
}

function updateLocal(currentUser, updates) {
  const users = getStoredUsers();
  const profileId = currentUser.idNumber || currentUser.studentId;
  const updatedUser = {
    ...currentUser,
    ...updates,
    idNumber: profileId,
    studentId: profileId,
  };

  if (updates.name) {
    updatedUser.fullName = updates.name;
  }

  const nextUsers = users.map((user) =>
    (user.idNumber === profileId || user.studentId === profileId) ? updatedUser : user
  );

  saveUsers(nextUsers);
  setCurrentUser(updatedUser);
  return { success: true, user: updatedUser };
}

// ─── Appwrite mode ───────────────────────────────────────────

function profileFromRow(row, email, role) {
  return {
    id: row.$id,
    idNumber: row.id_number,
    studentId: row.id_number,
    email: email || row.email,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    fullName: row.full_name,
    address: row.address || undefined,
    mobile: row.mobile || undefined,
    dietaryPreferences: row.dietary_preferences || undefined,
    role,
    createdAt: row.$createdAt,
  };
}

// Load the logged-in user's profile row and check admin team membership.
async function loadAppwriteProfile() {
  const user = await appwrite.account.get();
  const [row, teamList] = await Promise.all([
    appwrite.db.getRow({ databaseId: DATABASE_ID, tableId: TABLES.profiles, rowId: user.$id }),
    appwrite.teams.list(),
  ]);
  const isAdmin = teamList.teams.some((team) => team.$id === ADMIN_TEAM);
  return profileFromRow(row, user.email, isAdmin ? 'admin' : 'customer');
}

async function registerAppwrite(fields) {
  if (fields.password.length < 8) {
    return { success: false, message: 'Password must be at least 8 characters.' };
  }

  try {
    await callApi('register', {
      idNumber: fields.profileId,
      email: fields.profileEmail,
      firstName: fields.firstName,
      lastName: fields.lastName,
      password: fields.password,
    });
  } catch (error) {
    return { success: false, message: errorMessage(error) };
  }

  return { success: true, user: { idNumber: fields.profileId, email: fields.profileEmail } };
}

async function loginAppwrite(profileId, password) {
  let email;
  try {
    ({ email } = await callApi('emailForIdNumber', { idNumber: profileId }));
  } catch (error) {
    return { success: false, message: errorMessage(error) };
  }

  if (!email) {
    return { success: false, message: 'Student ID not found. Please register first.' };
  }

  // Replace any old session left in this browser.
  await appwrite.account.deleteSession({ sessionId: 'current' }).catch(() => {});

  try {
    await appwrite.account.createEmailPasswordSession({ email, password });
  } catch (error) {
    if (error.code === 401) {
      return { success: false, message: 'Incorrect password. Please try again.' };
    }
    return { success: false, message: errorMessage(error) };
  }

  try {
    const user = await loadAppwriteProfile();
    setCurrentUser(user);
    return { success: true, user };
  } catch (error) {
    await appwrite.account.deleteSession({ sessionId: 'current' }).catch(() => {});
    return { success: false, message: errorMessage(error, 'Could not load your profile.') };
  }
}

async function updateAppwrite(currentUser, updates) {
  const changes = {};
  ['name', 'firstName', 'lastName', 'address', 'mobile', 'dietaryPreferences'].forEach((key) => {
    if (updates[key] !== undefined) {
      changes[key] = updates[key];
    }
  });

  try {
    const { row } = await callApi('updateProfile', changes);
    const updatedUser = profileFromRow(row, currentUser.email, currentUser.role);
    setCurrentUser(updatedUser);
    return { success: true, user: updatedUser };
  } catch (error) {
    return { success: false, message: errorMessage(error, 'Could not save your profile.') };
  }
}

// ─── Public API ──────────────────────────────────────────────

async function registerUser(input) {
  const fields = normaliseRegistration(input);
  if (fields.error) {
    return { success: false, message: fields.error };
  }

  return appwrite ? registerAppwrite(fields) : registerLocal(fields);
}

async function loginUser({ idNumber, password }) {
  const profileId = (idNumber || '').trim();
  if (!profileId || !password) {
    return { success: false, message: 'Please enter your ID number and password.' };
  }

  return appwrite ? loginAppwrite(profileId, password) : loginLocal(profileId, password);
}

async function logoutUser() {
  clearCurrentUser();
  if (appwrite) {
    await appwrite.account.deleteSession({ sessionId: 'current' }).catch(() => {});
  }
  return { success: true };
}

async function updateCurrentUser(updates) {
  const currentUser = getCurrentUser();
  if (!currentUser) {
    return { success: false, message: 'No account is currently logged in.' };
  }

  return appwrite ? updateAppwrite(currentUser, updates) : updateLocal(currentUser, updates);
}

export { getStoredUsers, getCurrentUser, registerUser, loginUser, logoutUser, clearCurrentUser, updateCurrentUser };
