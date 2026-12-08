import { Account, Client, Functions, TablesDB, Teams } from 'appwrite';

// Set these in .env.local (see .env.example). When either is missing the app
// falls back to browser localStorage, so it still runs without an Appwrite project.
const endpoint = process.env.REACT_APP_APPWRITE_ENDPOINT;
const projectId = process.env.REACT_APP_APPWRITE_PROJECT_ID;

export const DATABASE_ID = 'palitdaan';
export const TABLES = {
  profiles: 'profiles',
  menuItems: 'menu_items',
  orders: 'orders',
};
export const ADMIN_TEAM = 'admins';
const API_FUNCTION = 'api';

const client = endpoint && projectId
  ? new Client().setEndpoint(endpoint).setProject(projectId)
  : null;

// null in offline mode, so callers can write `if (!appwrite) { ...localStorage... }`.
export const appwrite = client
  ? {
      account: new Account(client),
      db: new TablesDB(client),
      teams: new Teams(client),
      functions: new Functions(client),
    }
  : null;

export function isAppwriteEnabled() {
  return appwrite !== null;
}

// Turn an Appwrite error into a message that can be shown to users.
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return (error && error.message) || fallback;
}

// Call the "api" Appwrite Function (appwrite/functions/api) and return its JSON.
// Throws an Error with the server's message when the call fails.
export async function callApi(action, payload = {}) {
  const execution = await appwrite.functions.createExecution({
    functionId: API_FUNCTION,
    body: JSON.stringify({ action, ...payload }),
  });

  let result;
  try {
    result = JSON.parse(execution.responseBody || '{}');
  } catch {
    result = {};
  }

  if (!result.ok) {
    throw new Error(result.error || 'The server could not complete the request.');
  }
  return result;
}
