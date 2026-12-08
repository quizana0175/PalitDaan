# Palit Daan — Architecture

## 1. Overview

Palit Daan is a **single-page application (SPA)** built with React (Create React App). Data access goes through one layer in `src/utils/`, which works in one of two modes:

- **Appwrite mode:** used when `REACT_APP_APPWRITE_ENDPOINT` and `REACT_APP_APPWRITE_PROJECT_ID` are set. Data is stored in an Appwrite Cloud database and accessed over HTTPS through Appwrite's **REST API**. Actions that need trusted rules (sign-up, ordering, payment, profile changes) run in an **Appwrite Function**.
- **Offline demo mode:** used when those variables are missing. Data is stored in the browser's `localStorage`, as in the first prototype.

```text
┌─────────────── Browser ───────────────┐          ┌──────────────── Appwrite Cloud ────────────────┐
│                                       │  HTTPS   │                                                │
│  Pages ──▶ src/utils/ (data layer) ───┼─────────▶│  Account / Teams    /account, /teams           │
│              auth.js  menu.js         │  JSON    │  TablesDB           /tablesdb/palitdaan/...    │
│              orders.js                │          │  Function "api"     /functions/api/executions  │
│                 │                     │          │        │  (server key)                         │
│                 ▼ (offline mode)      │          │        ▼                                       │
│            localStorage               │          │  profiles · menu_items · orders  + permissions │
└───────────────────────────────────────┘          └────────────────────────────────────────────────┘
```

Pages never call Appwrite or `localStorage` directly (except the cart, which is always kept in the browser). They call async functions such as `fetchMenuItems()` or `placeOrder()`, and the data layer chooses the mode.

## 2. Technology Stack

| Layer | Technology |
| --- | --- |
| UI | React 19, JSX, plain CSS (`src/css/`) |
| Routing | React Router 7 |
| Build / dev server | Create React App (`react-scripts` 5) |
| Backend | Appwrite Cloud: TablesDB (database), Auth, Teams, Functions (Node.js 22) |
| API client | `appwrite` web SDK (browser), `node-appwrite` (setup script and function) |
| Testing | Jest + React Testing Library |
| Offline persistence | Browser `localStorage` |
| Runtime | Node.js 20.6+ for development and the setup script |

## 3. Source Layout

```text
src/
├── index.js              # React entry point
├── App.js                # Top-level routes: login, signup, and the app shell
├── layouts/
│   ├── PalitDaan.jsx     # App shell: Navbar + Sidebar + MainContent
│   └── MainContent.jsx   # Inner routes for logged-in pages, admin guard
├── components/           # Reusable UI: Navbar, Sidebar, FoodCard
├── pages/                # One component per screen
├── lib/
│   └── appwriteClient.js # Appwrite client from env variables (or null), callApi() helper
├── utils/                # Data layer
│   ├── auth.js           # Sign up, log in/out, profile, session cache
│   ├── menu.js           # Menu items, add item, restock
│   └── orders.js         # Place, pay, list and update orders
├── css/                  # Stylesheets per page/component
└── assets/               # Images and logos
appwrite/
├── setup.mjs             # Creates database, tables, permissions, team, menu; deploys the function
└── functions/api/
    ├── package.json
    └── src/
        ├── main.js       # Entry point: routes actions, verifies the caller
        └── handlers.js   # Business logic (unit-tested)
tests/                    # Jest tests: offline mode, mocked Appwrite mode, function logic
```

## 4. Routes

| Path | Component | Access |
| --- | --- | --- |
| `/`, `/login` | `Login` | Public |
| `/signup`, `/register` | `SignUp` | Public |
| `/dashboard` | `Dashboard` | Customer |
| `/menu` | `MenuPage` | Customer |
| `/special-instructions` | `SpecialInstructions` | Customer |
| `/cart` | `Cart` | Customer |
| `/pendingorders` | `PendingOrders` | Customer |
| `/orderhistory`, `/orders` | `OrderHistory` | Customer |
| `/profilesettings`, `/profile` | `ProfileSettings` | Logged-in user |
| `/admin` | `AdminPage` (via `AdminOnly` guard) | Admin only |

The route guard only hides screens. In Appwrite mode the server enforces the real access rules (section 6).

## 5. Data Model

### Appwrite tables (database `palitdaan`)

```text
profiles    $id (= Appwrite user ID) · id_number (unique) · email · first_name · last_name · full_name
            address · mobile · dietary_preferences
menu_items  $id · name · description · price (float ≥ 0) · image · stock (integer ≥ 0)
orders      $id · $sequence (shown as "#<n>") · user_id · customer_name · items (JSON text: cart items)
            total · status (enum) · status_updated_at
```

Admins are members of the **`admins`** team. There is no role column, so a user cannot make themselves an admin by editing data.

### The `api` function

The browser calls `POST /functions/api/executions` with a JSON body `{ "action": "...", ... }`. Responses are `{ "ok": true, ... }` or `{ "ok": false, "error": "..." }`.

| Action | Login needed | What it does |
| --- | --- | --- |
| `register` | No | Checks the ID number is free, creates the Appwrite user and their profile row |
| `emailForIdNumber` | No | Returns the login email for an ID number (login uses ID numbers, Appwrite uses emails) |
| `placeOrder` | Yes | Checks stock, then deducts stock and creates the order in one transaction; total uses database prices |
| `payOrder` | Yes | Moves the caller's own *Pending Payment* order to *Paid & Preparing* |
| `updateProfile` | Yes | Updates name, address, mobile and dietary preferences only |

The function uses the short-lived server key Appwrite passes in the `x-appwrite-key` header. It identifies the caller by checking their session JWT with Appwrite (`account.get()`), so the user ID cannot be faked.

### Direct REST calls from the browser

| Function in `src/utils/` | Request |
| --- | --- |
| `loginUser` | `api` → `emailForIdNumber`, then `POST /account/sessions/email`, `GET /account`, `GET /teams`, `GET .../profiles/rows/{id}` |
| `logoutUser` | `DELETE /account/sessions/current` |
| `fetchMenuItems` | `GET /tablesdb/palitdaan/tables/menu_items/rows` |
| `addMenuItem` | `POST /tablesdb/palitdaan/tables/menu_items/rows` |
| `restockMenuItem` | `PATCH .../menu_items/rows/{id}/stock/increment` |
| `fetchPendingOrders` / `fetchOrderHistory` / `fetchAllOrders` | `GET /tablesdb/palitdaan/tables/orders/rows?queries=...` |
| `updateOrderStatus` | `PATCH /tablesdb/palitdaan/tables/orders/rows/{id}` |

### Offline mode (localStorage keys)

| Key | Contents |
| --- | --- |
| `palitdaan_users` | User accounts (offline only) |
| `palitdaan_current_user` | Cached profile of the logged-in user (both modes) |
| `palitdaan_menu_items` | Menu items and stock |
| `cart` | Cart items (both modes) |
| `order_counter`, `pending_orders`, `order_history` | Orders |

```text
CartItem  { id, food: MenuItem, comment, allergens: string[], quantity }
Order     { id: '#<n>', rowId?, date, createdAt, items: CartItem[], total, status, customerName, statusUpdatedAt? }
```

### Order status lifecycle

```text
Pending Payment ──pay──▶ Paid & Preparing ──▶ Being Prepared ──▶ Ready for Pickup ──▶ Completed
        │
        └──────────────────────────── (admin, any time) ───────────────────────▶ Canceled
```
Pending Orders shows every status except Completed and Canceled; Order History shows those two.

## 6. Security (Appwrite mode)

- **Passwords** are hashed and checked by Appwrite Auth; the app never stores them.
- **Permissions** (set by `appwrite/setup.mjs`):

  | Table | Table permissions | Row permissions |
  | --- | --- | --- |
  | `profiles` | none | each user can read their own row |
  | `menu_items` | read: anyone · create/update/delete: `admins` team | — |
  | `orders` | read and update: `admins` team | each customer can read their own orders |

  Customers cannot create or change profiles or orders directly; they go through the `api` function.
- **The `api` function** enforces the rules that permissions alone can't: stock checks, server-side prices, one-time payment of one's own order, and which profile fields may change.
- **Secrets:** the browser only knows the endpoint and project ID. The API key used by `setup.mjs` lives in `.env.local` without a `REACT_APP_` prefix, so it is never bundled into the app.

## 7. Known Limitations

- **Offline mode is not secure:** passwords are stored in plain text and role checks happen in client code. Use it for demos only.
- **`emailForIdNumber` reveals emails:** anyone who knows an ID number can find the matching email, because login uses ID numbers while Appwrite Auth uses emails. Acceptable for a class project; a production app would log in by email.
- **Profile email is read-only in Appwrite mode:** changing the login email would need Appwrite's email-change flow, which is not built yet.
- **Admins are added manually** with `setup.mjs make-admin` or in the Appwrite console.
- **Payment is simulated.**
- **No user scoping in offline mode:** all customers on one browser see the same orders (backlog ORD-04). Appwrite mode shows each customer only their own orders.
- **Function cold starts:** the first call after a period of inactivity can take a few seconds on the Free plan.
