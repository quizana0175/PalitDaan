// Palit Daan API — Appwrite Function entry point.
//
// The browser calls this function with a JSON body: { "action": "<name>", ...fields }.
// Responses are JSON: { "ok": true, ...data } or { "ok": false, "error": "<message>" }.
//
// Public actions:     register, emailForIdNumber
// Logged-in actions:  placeOrder, payOrder, updateProfile
//
// The function uses the short-lived API key Appwrite provides in the
// x-appwrite-key header (scopes are set by appwrite/setup.mjs). The caller is
// identified by verifying their session JWT with Appwrite, not by trusting a header.

import { Account, Client, ID, Permission, Query, Role, TablesDB, Users } from 'node-appwrite';
import { ApiError, PUBLIC_ACTIONS, USER_ACTIONS } from './handlers.js';

function endpoint() {
  return process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.PALITDAAN_ENDPOINT;
}

async function callerId(req) {
  const jwt = req.headers['x-appwrite-user-jwt'];
  if (!jwt) {
    return null;
  }

  const userClient = new Client()
    .setEndpoint(endpoint())
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setJWT(jwt);

  try {
    const user = await new Account(userClient).get();
    return user.$id;
  } catch {
    return null;
  }
}

export default async ({ req, res, error }) => {
  const client = new Client()
    .setEndpoint(endpoint())
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key']);

  const deps = {
    db: new TablesDB(client),
    users: new Users(client),
    ID,
    Permission,
    Query,
    Role,
  };

  let body;
  try {
    body = req.bodyJson ?? {};
  } catch {
    return res.json({ ok: false, error: 'Request body must be JSON.' }, 400);
  }

  const action = body.action;

  try {
    if (PUBLIC_ACTIONS[action]) {
      const data = await PUBLIC_ACTIONS[action](deps, body);
      return res.json({ ok: true, ...data });
    }

    if (USER_ACTIONS[action]) {
      const userId = await callerId(req);
      if (!userId) {
        return res.json({ ok: false, error: 'Please log in again.' }, 401);
      }
      const row = await USER_ACTIONS[action](deps, body, userId);
      return res.json({ ok: true, row });
    }

    return res.json({ ok: false, error: 'Unknown action.' }, 400);
  } catch (err) {
    if (err instanceof ApiError) {
      return res.json({ ok: false, error: err.message }, err.status);
    }
    error(`${action} failed: ${err.message}`);
    return res.json({ ok: false, error: 'Something went wrong. Please try again.' }, 500);
  }
};
