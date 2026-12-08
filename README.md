# Palit Daan

Palit Daan is a React-based canteen pre-order application. Customers can browse available food, add items to a cart, submit special instructions and allergen notes, place orders, and review their order history and profile.

Administrators can manage order statuses, add menu items, and restock inventory.

The app has two data modes:

- **Appwrite mode:** accounts, menu, and orders are stored in an Appwrite database and accessed through Appwrite's REST API. Passwords are handled by Appwrite Auth, table and row permissions control who can read or change what, and an Appwrite Function handles ordering, payment and sign-up. See [Connect to Appwrite](#connect-to-appwrite-rest-api).
- **Offline demo mode:** used automatically when Appwrite is not configured. Everything is stored in the browser's local storage.

## Problem

During short breaks between classes, canteen queues are long, popular items sell out without warning, and special requests or allergies are often miscommunicated. Palit Daan lets customers order ahead and lets canteen staff see orders and stock before the rush.

## Target Users

- **Customers** (students and staff): browse the menu, order ahead, note allergens, and track orders until pickup.
- **Canteen administrators**: manage order status, menu items, and stock.

## Project Links

| | |
| --- | --- |
| Repository | https://github.com/quizana0175/PalitDaan |
| Requirements & backlog | [docs/requirements.md](docs/requirements.md) |
| Architecture | [docs/architecture.md](docs/architecture.md) |
| Team roles | [docs/team-roles.md](docs/team-roles.md) |
| Contributing guide | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Features

- Customer registration with password rules (live checklist) and sign-in
- Food menu with stock availability
- Dashboard with the full menu and a "Palit ka ani ug balik?" section for previous purchases
- Cart and order placement, including stock checks
- Order statuses for payment, preparation, pickup, completion, or cancellation
- Order history and profile settings
- Admin panel for order and menu inventory management
- Forest-green and sage interface theme

## Tech Stack

- React and JavaScript
- React Router
- CSS
- Node.js and npm
- Appwrite: database (TablesDB), Auth, Teams and Functions, through its REST API via the `appwrite` web SDK (`node-appwrite` for the setup script and function)
- Browser local storage for the offline demo mode and the cart

## Requirements

- Node.js 20.6 or later (18 is enough for offline mode only)
- npm (included with Node.js)

## Quick Start (Command Prompt)

A summary of the steps below. See [Run the Project on Windows](#run-the-project-on-windows) and [Connect to Appwrite](#connect-to-appwrite-rest-api) for details.

1. Open Command Prompt in the project folder:

   ```bat
   cd /d C:\path\to\PalitDaan
   ```

2. Install dependencies (first time, or after pulling new changes):

   ```bat
   npm install
   ```

3. **First time with Appwrite only:** put your Appwrite settings in `.env.local` (or `.env`), then set up the project. Skip this for offline mode.

   ```bat
   node --env-file=.env.local appwrite/setup.mjs
   ```

   If your settings are in `.env`, use `--env-file=.env` instead. Wait for **"Setup complete."**

4. Start the app:

   ```bat
   npm start
   ```

   Open [http://localhost:3000](http://localhost:3000). Keep the window open while using the app; press `Ctrl+C`, then `Y`, to stop it.

5. **First time with Appwrite only:** sign up in the app, then make yourself an admin from a **second** Command Prompt window (the first one is running the app):

   ```bat
   cd /d C:\path\to\PalitDaan
   node --env-file=.env.local appwrite/setup.mjs make-admin <your ID number>
   ```

   Log out and back in to see the **Admin Panel**.

**After the first time,** you only need steps 1 and 4. If you change `.env.local` or `.env`, stop the app and run `npm start` again; settings are only read at startup.

## Run the Project on Windows

1. Open Command Prompt (press `Win + R`, type `cmd`, press Enter). In VS Code, open a terminal and choose **Command Prompt** from the terminal profile dropdown.
2. Clone the repository, or change into your existing project folder:

   ```bat
   git clone https://github.com/quizana0175/PalitDaan.git
   cd PalitDaan
   ```

   If the project is on another drive or its path contains spaces, use `cd /d` and quote the path, for example:

   ```bat
   cd /d "Z:\L15X11W36\DRAFTS & TEMPS\PalitDaan"
   ```

3. Install dependencies:

   ```bat
   npm install
   ```

4. Start the development server:

   ```bat
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000).

Press `Ctrl+C` in the terminal to stop the server (answer `Y` if asked "Terminate batch job?").

Without Appwrite settings the app runs in offline demo mode. To use the database, follow the next section.

## Connect to Appwrite (REST API)

You need Node.js 20.6 or later for the setup script.

1. Sign up at [cloud.appwrite.io](https://cloud.appwrite.io) (the Free plan is enough) and create a project named `PalitDaan`.
2. **Add a Web platform:** in the project overview, click **Add platform → Web** and enter `localhost` as the hostname. Without this, the browser blocks requests to Appwrite.
3. **Copy the project settings:** in **Settings**, copy the **Project ID** and the **API Endpoint** (for example `https://<region>.cloud.appwrite.io/v1`).
4. **Create an API key** (**Overview → Integrations → API keys**, or **Settings → API keys**). Give it these scopes: `databases`, `tables`, `columns`, `indexes`, `rows`, `users`, `teams` and `functions` (read and write). This key is secret: it is only used by the setup script.
5. **Create your local settings file** in the project folder:

   ```bat
   copy .env.example .env.local
   ```

   Open `.env.local` and fill in `REACT_APP_APPWRITE_ENDPOINT`, `REACT_APP_APPWRITE_PROJECT_ID` and `APPWRITE_API_KEY`. `.env.local` is git-ignored; never commit it or share the API key.
6. **Run the setup script.** It creates the database, tables, permissions, the `admins` team and the default menu, and it deploys the `api` function:

   ```bat
   node --env-file=.env.local appwrite/setup.mjs
   ```

   It is safe to run again, for example after changing the function code.
7. **Restart the development server** (`Ctrl+C`, then `npm start`). Environment variables are only read at startup.
8. **Create an admin:** sign up in the app (for example with ID number `admin`), then run:

   ```bat
   node --env-file=.env.local appwrite/setup.mjs make-admin admin
   ```

   Log out and back in to see the **Admin Panel**. You can also add members to the **admins** team in the Appwrite console under **Auth → Teams**.

### REST API endpoints used

The app calls these through the `appwrite` web SDK, which sends HTTPS requests to your Appwrite endpoint (`https://<region>.cloud.appwrite.io/v1`):

| Method & path | Purpose | Who |
| --- | --- | --- |
| `POST /functions/api/executions` | Calls the `api` function: `register`, `emailForIdNumber`, `placeOrder`, `payOrder`, `updateProfile` | Anyone (actions check login themselves) |
| `POST /account/sessions/email` | Log in | Anyone |
| `DELETE /account/sessions/current` | Log out | Logged in |
| `GET /account` · `GET /teams` | Current user and admin-team check | Logged in |
| `GET /tablesdb/palitdaan/tables/profiles/rows/{id}` | Read own profile | Logged in (own row only) |
| `GET /tablesdb/palitdaan/tables/menu_items/rows` | Read the menu | Anyone |
| `POST /tablesdb/palitdaan/tables/menu_items/rows` | Add a menu item | Admins |
| `PATCH /tablesdb/palitdaan/tables/menu_items/rows/{id}/stock/increment` | Restock | Admins |
| `GET /tablesdb/palitdaan/tables/orders/rows` | Own orders (admins: all orders) | Logged in |
| `PATCH /tablesdb/palitdaan/tables/orders/rows/{id}` | Change order status | Admins |

The app code is in [src/lib/appwriteClient.js](src/lib/appwriteClient.js) and [src/utils/](src/utils/). The server function is in [appwrite/functions/api/](appwrite/functions/api/), and tables and permissions are defined in [appwrite/setup.mjs](appwrite/setup.mjs).

## Demo Administrator Account (offline mode)

In offline demo mode, on the login screen, enter:

| Field | Value |
| --- | --- |
| ID Number | `admin` |
| Password | `admin123` |

The admin account is initialized in the browser when a user signs in. After login, open **Admin Panel** in the sidebar to:

- Change an order to Pending Payment, Paid & Preparing, Being Prepared, Ready for Pickup, Completed, or Canceled.
- Restock existing menu items.
- Add menu items with a name, description, price, starting stock, and optional image URL.

These are demo credentials, not secure production credentials. In offline mode, passwords and role checks are handled in client-side code and browser storage. Do not use offline mode for real customer accounts or sensitive data; use Appwrite mode instead.

## Useful Commands

```bat
npm start
npm test -- --watchAll=false
npm run build
```

The build command creates the production bundle in `build/`.

## Project Structure

```text
PalitDaan/
├── docs/                 # requirements, architecture, team roles
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── css/
│   ├── layouts/
│   ├── lib/
│   │   └── appwriteClient.js
│   ├── pages/
│   └── utils/            # data layer: Appwrite REST API or localStorage
│       ├── auth.js
│       ├── menu.js
│       └── orders.js
├── appwrite/
│   ├── setup.mjs         # creates tables, permissions, team, menu; deploys the function
│   └── functions/api/    # server function: sign-up, login lookup, orders, payment, profile
├── tests/                # Jest tests
├── .env.example
├── CONTRIBUTING.md
├── package.json
└── README.md
```

## Troubleshooting

- **`'npm' is not recognized as an internal or external command`:** install Node.js, then close and reopen Command Prompt.
- **`package.json` cannot be found:** change into the project directory (`cd /d <path>`) before running npm.
- **A dependency is missing:** run `npm install`.
- **The app still uses offline mode after adding Appwrite settings:** check that the file is named `.env.local` (not `.env.local.txt`) and is in the project folder, then restart `npm start`.
- **`node: bad option: --env-file`:** update Node.js to 20.6 or later.
- **Network or CORS errors in the browser console:** add a **Web** platform with hostname `localhost` to your Appwrite project (step 2 above).
- **"Student ID not found" in Appwrite mode:** that account doesn't exist in Appwrite yet. Sign up again; offline-mode accounts are not copied to Appwrite.
- **"The server could not complete the request" or "Function with the requested ID could not be found":** run the setup script again and check that it ends with "Setup complete". Build errors are shown in the Appwrite console under **Functions → api → Deployments**.
- **"not authorized" errors:** make sure you are logged in; admin actions need the account to be in the **admins** team (step 8 above).
- **Port 3000 is already in use:** stop the other development server, or use the alternate port offered by the start command.

To reinstall exactly the dependencies recorded in the lockfile:

```bat
npm ci
```

---

# 🌱 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow. In short:

1. Pick a card on the task board and make sure it has a GitHub issue.
2. Branch from `main` as `feature/<issue>-<short-name>` or `fix/<issue>-<short-name>`.
3. Commit with Conventional Commits, e.g. `feat(auth): implement login form`.
4. Open a pull request that says `Closes #<issue>` and get at least one peer review.
5. Never commit directly to `main` or commit real secrets.

---

# 👥 Team

| Member | Role |
| --- | --- |
| Quizana, Louise Daniella V. | Project Lead / Developer |
| _TODO: add team members_ | |

See [docs/team-roles.md](docs/team-roles.md) for responsibilities.

---

# 📄 License

This project is intended for educational and academic purposes.
