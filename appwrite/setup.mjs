// Palit Daan — Appwrite setup script.
//
// Creates (or updates) everything the app needs in your Appwrite project:
// the database, tables, permissions, indexes, the "admins" team, the default
// menu, and the "api" function. Safe to run more than once.
//
// Usage (from the project folder, Node 20.6 or later):
//   node --env-file=.env.local appwrite/setup.mjs
//   node --env-file=.env.local appwrite/setup.mjs make-admin <ID number>
//
// Needs these in .env.local:
//   REACT_APP_APPWRITE_ENDPOINT, REACT_APP_APPWRITE_PROJECT_ID   (also used by the app)
//   APPWRITE_API_KEY   secret server key, NOT prefixed with REACT_APP_ so it is
//                      never bundled into the browser app

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Client, Functions, ID, Permission, Query, Role, Runtime,
  TablesDB, TablesDBIndexType, Teams, Users,
} from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';

const here = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_ID = 'palitdaan';
const ADMIN_TEAM = 'admins';
const FUNCTION_ID = 'api';
const ORDER_STATUSES = [
  'Pending Payment', 'Paid & Preparing', 'Being Prepared',
  'Ready for Pickup', 'Completed', 'Canceled',
];

const endpoint = process.env.REACT_APP_APPWRITE_ENDPOINT;
const projectId = process.env.REACT_APP_APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;

if (!endpoint || !projectId || !apiKey) {
  console.error('Missing settings. Add REACT_APP_APPWRITE_ENDPOINT, REACT_APP_APPWRITE_PROJECT_ID and APPWRITE_API_KEY to .env.local,');
  console.error('then run: node --env-file=.env.local appwrite/setup.mjs');
  process.exit(1);
}

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const db = new TablesDB(client);
const teams = new Teams(client);
const users = new Users(client);
const functions = new Functions(client);

const admins = Role.team(ADMIN_TEAM);

// ─── Schema ──────────────────────────────────────────────────

const TABLES = [
  {
    id: 'profiles',
    name: 'Profiles',
    // No table-wide access: each user gets read access to their own row,
    // and only the api function (server key) creates or changes rows.
    permissions: [],
    rowSecurity: true,
    columns: [
      { type: 'varchar', key: 'id_number', size: 50, required: true },
      { type: 'varchar', key: 'email', size: 254, required: true },
      { type: 'varchar', key: 'first_name', size: 100, required: false },
      { type: 'varchar', key: 'last_name', size: 100, required: false },
      { type: 'varchar', key: 'full_name', size: 200, required: true },
      { type: 'varchar', key: 'address', size: 300, required: false },
      { type: 'varchar', key: 'mobile', size: 100, required: false },
      { type: 'varchar', key: 'dietary_preferences', size: 100, required: false },
    ],
    indexes: [{ key: 'id_number_unique', type: TablesDBIndexType.Unique, columns: ['id_number'] }],
  },
  {
    id: 'menu_items',
    name: 'Menu items',
    permissions: [
      Permission.read(Role.any()),
      Permission.create(admins),
      Permission.update(admins),
      Permission.delete(admins),
    ],
    rowSecurity: false,
    columns: [
      { type: 'varchar', key: 'name', size: 100, required: true },
      { type: 'varchar', key: 'description', size: 500, required: false },
      { type: 'float', key: 'price', required: true, min: 0 },
      { type: 'varchar', key: 'image', size: 2000, required: false },
      { type: 'integer', key: 'stock', required: true, min: 0 },
    ],
    indexes: [],
  },
  {
    id: 'orders',
    name: 'Orders',
    // Admins read and update every order. Each customer gets read access to
    // their own orders (set per row by the api function).
    permissions: [Permission.read(admins), Permission.update(admins)],
    rowSecurity: true,
    columns: [
      { type: 'varchar', key: 'user_id', size: 36, required: true },
      { type: 'varchar', key: 'customer_name', size: 200, required: false },
      { type: 'longtext', key: 'items', required: true },
      { type: 'float', key: 'total', required: true, min: 0 },
      { type: 'enum', key: 'status', elements: ORDER_STATUSES, required: true },
      { type: 'datetime', key: 'status_updated_at', required: false },
    ],
    indexes: [
      { key: 'user_id_idx', type: TablesDBIndexType.Key, columns: ['user_id'] },
      { key: 'status_idx', type: TablesDBIndexType.Key, columns: ['status'] },
    ],
  },
];

const DEFAULT_MENU = [
  ['Classic Cheeseburger', 'Juicy beef patty with melted cheese, fresh lettuce, and tomatoes.', 85,
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=60'],
  ['Spicy Fried Chicken', 'Crispy and spicy golden fried chicken served with rice.', 110,
    'https://www.cubesnjuliennes.com/wp-content/uploads/2018/12/Spicy-Chicken-Fry-Recipe.jpg'],
  // No image URL: the app shows its bundled mango graham photo.
  ['Mango Graham Shake', 'Sweet and refreshing mango shake topped with crushed graham.', 65, null],
  ['Pork Sisig Combo', 'Sizzling pork sisig with a sunny side up egg and garlic rice.', 130,
    'https://images.summitmedia-digital.com/spotph/images/2020/05/29/5-1590750776.jpg'],
  ['Spaghetti Bolognese', 'Classic Italian pasta with a rich and meaty tomato sauce.', 95,
    'https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=500&q=60'],
  ['Halo-Halo Special', 'Traditional Filipino crushed ice dessert loaded with sweet treats.', 80,
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=500&q=60'],
  ['Pork BBQ Ribs', 'Tender, slow-cooked pork ribs glazed with a sweet and smoky BBQ sauce.', 75,
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=500&q=60'],
  ['Buko Pandan Salad', 'Creamy dessert made of pandan-flavored gelatins and shredded young coconut.', 55,
    'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=500&q=60'],
];

// ─── Helpers ─────────────────────────────────────────────────

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function exists(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err.code === 404) {
      return null;
    }
    throw err;
  }
}

async function createColumn(tableId, column) {
  const base = { databaseId: DATABASE_ID, tableId, key: column.key, required: column.required };
  switch (column.type) {
    case 'varchar':
      return db.createVarcharColumn({ ...base, size: column.size });
    case 'longtext':
      return db.createLongtextColumn(base);
    case 'float':
      return db.createFloatColumn({ ...base, min: column.min });
    case 'integer':
      return db.createIntegerColumn({ ...base, min: column.min });
    case 'enum':
      return db.createEnumColumn({ ...base, elements: column.elements });
    case 'datetime':
      return db.createDatetimeColumn(base);
    default:
      throw new Error(`Unknown column type ${column.type}`);
  }
}

// Columns and indexes are created in the background; wait until they are ready.
async function waitUntilAvailable(tableId, what) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const table = await db.getTable({ databaseId: DATABASE_ID, tableId });
    const items = table[what];
    const failed = items.find((item) => item.status === 'failed');
    if (failed) {
      throw new Error(`${tableId}.${failed.key} failed: ${failed.error}`);
    }
    if (items.every((item) => item.status === 'available')) {
      return table;
    }
    await sleep(1000);
  }
  throw new Error(`Timed out waiting for ${tableId} ${what}`);
}

// ─── Steps ───────────────────────────────────────────────────

async function setupDatabase() {
  if (!(await exists(() => db.get({ databaseId: DATABASE_ID })))) {
    await db.create({ databaseId: DATABASE_ID, name: 'Palit Daan' });
    console.log('Created database "palitdaan"');
  }

  for (const spec of TABLES) {
    const existing = await exists(() => db.getTable({ databaseId: DATABASE_ID, tableId: spec.id }));
    if (existing) {
      await db.updateTable({
        databaseId: DATABASE_ID,
        tableId: spec.id,
        name: spec.name,
        permissions: spec.permissions,
        rowSecurity: spec.rowSecurity,
      });
    } else {
      await db.createTable({
        databaseId: DATABASE_ID,
        tableId: spec.id,
        name: spec.name,
        permissions: spec.permissions,
        rowSecurity: spec.rowSecurity,
      });
      console.log(`Created table "${spec.id}"`);
    }

    const current = existing || { columns: [], indexes: [] };
    const haveColumns = new Set(current.columns.map((c) => c.key));
    for (const column of spec.columns) {
      if (!haveColumns.has(column.key)) {
        await createColumn(spec.id, column);
        console.log(`  + column ${spec.id}.${column.key}`);
      }
    }
    await waitUntilAvailable(spec.id, 'columns');

    const haveIndexes = new Set(current.indexes.map((i) => i.key));
    for (const index of spec.indexes) {
      if (!haveIndexes.has(index.key)) {
        await db.createIndex({ databaseId: DATABASE_ID, tableId: spec.id, ...index });
        console.log(`  + index ${spec.id}.${index.key}`);
      }
    }
    await waitUntilAvailable(spec.id, 'indexes');
  }
}

async function setupTeam() {
  if (!(await exists(() => teams.get({ teamId: ADMIN_TEAM })))) {
    await teams.create({ teamId: ADMIN_TEAM, name: 'Admins' });
    console.log('Created team "admins"');
  }
}

async function seedMenu() {
  const existing = await db.listRows({ databaseId: DATABASE_ID, tableId: 'menu_items', queries: [Query.limit(1)] });
  if (existing.rows.length > 0) {
    console.log('Menu already has items; skipping seed');
    return;
  }
  for (const [name, description, price, image] of DEFAULT_MENU) {
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: 'menu_items',
      rowId: ID.unique(),
      data: { name, description, price, image, stock: 10 },
    });
  }
  console.log(`Seeded ${DEFAULT_MENU.length} menu items`);
}

async function deployFunction() {
  const settings = {
    functionId: FUNCTION_ID,
    name: 'Palit Daan API',
    runtime: Runtime.Node22,
    execute: [Role.any()],
    entrypoint: 'src/main.js',
    commands: 'npm install',
    timeout: 30,
    logging: true,
    scopes: ['users.read', 'users.write', 'rows.read', 'rows.write', 'tables.read', 'databases.read'],
  };

  if (await exists(() => functions.get({ functionId: FUNCTION_ID }))) {
    await functions.update(settings);
  } else {
    await functions.create(settings);
    console.log('Created function "api"');
  }

  // Fallback in case the runtime does not provide APPWRITE_FUNCTION_API_ENDPOINT.
  const variables = await functions.listVariables({ functionId: FUNCTION_ID });
  if (!variables.variables.some((v) => v.key === 'PALITDAAN_ENDPOINT')) {
    await functions.createVariable({
      functionId: FUNCTION_ID, variableId: ID.unique(), key: 'PALITDAAN_ENDPOINT', value: endpoint,
    });
  }

  // Package appwrite/functions/api as a .tar.gz and upload it.
  const source = path.join(here, 'functions', 'api');
  const archiveName = `palitdaan-api-${Date.now()}.tar.gz`;
  const archive = path.join(os.tmpdir(), archiveName);
  // Relative archive name + cwd: GNU tar would read "C:\..." as a remote host.
  execFileSync('tar', ['-czf', archiveName, '--exclude=node_modules', '-C', source, '.'], { cwd: os.tmpdir() });

  try {
    const deployment = await functions.createDeployment({
      functionId: FUNCTION_ID,
      code: InputFile.fromPath(archive, 'code.tar.gz'),
      activate: true,
    });
    console.log('Uploaded function code; waiting for the build...');

    for (let attempt = 0; attempt < 90; attempt += 1) {
      const current = await functions.getDeployment({ functionId: FUNCTION_ID, deploymentId: deployment.$id });
      if (current.status === 'ready') {
        console.log('Function "api" is deployed');
        return;
      }
      if (current.status === 'failed' || current.status === 'canceled') {
        throw new Error(`Function build ${current.status}:\n${current.buildLogs}`);
      }
      await sleep(2000);
    }
    console.log('The build is still running. Check Functions → api → Deployments in the Appwrite console.');
  } finally {
    fs.rmSync(archive, { force: true });
  }
}

async function makeAdmin(idNumber) {
  if (!idNumber) {
    throw new Error('Usage: node --env-file=.env.local appwrite/setup.mjs make-admin <ID number>');
  }
  const result = await db.listRows({
    databaseId: DATABASE_ID,
    tableId: 'profiles',
    queries: [Query.equal('id_number', idNumber), Query.limit(1)],
  });
  const profile = result.rows[0];
  if (!profile) {
    throw new Error(`No account with ID number "${idNumber}". Sign up in the app first.`);
  }

  const memberships = await users.listMemberships({ userId: profile.$id });
  if (memberships.memberships.some((m) => m.teamId === ADMIN_TEAM)) {
    console.log(`${idNumber} is already an admin`);
    return;
  }
  await teams.createMembership({ teamId: ADMIN_TEAM, roles: ['admin'], userId: profile.$id });
  console.log(`${idNumber} is now an admin. Log out and back in to see the Admin Panel.`);
}

// ─── Main ────────────────────────────────────────────────────

const [command, arg] = process.argv.slice(2);

try {
  if (command === 'make-admin') {
    await makeAdmin(arg);
  } else {
    await setupDatabase();
    await setupTeam();
    await seedMenu();
    await deployFunction();
    console.log('\nSetup complete.');
  }
} catch (err) {
  console.error(`\nSetup failed: ${err.message}`);
  process.exit(1);
}
