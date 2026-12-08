# Palit Daan

Palit Daan is a React-based canteen pre-order application. Customers can browse available food, add items to a cart, submit special instructions and allergen notes, place orders, and review their order history and profile.

Administrators can manage order statuses, add menu items, and restock inventory. The app is currently a front-end demonstration: accounts, menu inventory, cart contents, and orders are stored in the browser's local storage. There is no server-side database or production authentication.

## Problem

During short breaks between classes, canteen queues are long, popular items sell out without warning, and special requests or allergies are often miscommunicated. Palit Daan lets customers order ahead and lets canteen staff see orders and stock before the rush.

## Target Users

- **Customers** (students and staff): browse the menu, order ahead, note allergens, and track orders until pickup.
- **Canteen administrators**: manage order status, menu items, and stock.

## Project Links

| | |
| --- | --- |
| Task board | _TODO: paste Trello/ClickUp board URL_ |
| Repository | https://github.com/quizana0175/PalitDaan |
| Requirements & backlog | [docs/requirements.md](docs/requirements.md) |
| Architecture | [docs/architecture.md](docs/architecture.md) |
| Team roles | [docs/team-roles.md](docs/team-roles.md) |
| Contributing guide | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Features

- Customer registration and sign-in
- Food menu with stock availability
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
- Browser local storage for demo data

## Requirements

- Node.js 18 or later
- npm (included with Node.js)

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

## Demo Administrator Account

On the login screen, enter:

| Field | Value |
| --- | --- |
| ID Number | `admin` |
| Password | `admin123` |

The admin account is initialized in the browser when a user signs in. After login, open **Admin Panel** in the sidebar to:

- Change an order to Pending Payment, Paid & Preparing, Being Prepared, Ready for Pickup, Completed, or Canceled.
- Restock existing menu items.
- Add menu items with a name, description, price, starting stock, and optional image URL.

These are demo credentials, not secure production credentials. Passwords and role checks are handled in client-side code and browser storage. Do not use this authentication or local storage for real customer accounts or sensitive data.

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
│   ├── pages/
│   └── utils/
│       ├── auth.js
│       └── menu.js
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
