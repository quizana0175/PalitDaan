# Palit Daan — Architecture

## 1. Overview

Palit Daan is a **single-page application (SPA)** built with React (Create React App). In the current release there is **no backend**: all data is kept in the browser's `localStorage`. This keeps the MVP simple to run and demo, at the cost of data being per-browser and not secure (see [Limitations](#6-known-limitations)).

```text
┌──────────────────────────── Browser ────────────────────────────┐
│                                                                 │
│  React SPA (src/)                                               │
│  ┌──────────────┐   ┌──────────────────┐   ┌─────────────────┐  │
│  │ Pages        │──▶│ Utils            │──▶│ localStorage    │  │
│  │ (UI + state) │   │ auth.js, menu.js │   │ (demo database) │  │
│  └──────────────┘   └──────────────────┘   └─────────────────┘  │
│        │  some pages read/write localStorage directly ──▲       │
│        └────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────┘
```

## 2. Technology Stack

| Layer | Technology |
| --- | --- |
| UI | React 19, JSX, plain CSS (`src/css/`) |
| Routing | React Router 7 |
| Build / dev server | Create React App (`react-scripts` 5) |
| Testing | Jest + React Testing Library |
| Persistence | Browser `localStorage` (demo only) |
| Runtime | Node.js 18+ for development |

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
├── utils/
│   ├── auth.js           # Users, login/logout, session, profile updates
│   └── menu.js           # Default menu, read/save menu and stock
├── css/                  # Stylesheets per page/component
└── assets/               # Images and logos
tests/                    # Jest tests (see CONTRIBUTING.md)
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

## 5. Data Model (localStorage)

| Key | Shape | Written by |
| --- | --- | --- |
| `palitdaan_users` | `User[]` | `utils/auth.js` |
| `palitdaan_current_user` | `User` (current session) | `utils/auth.js` |
| `palitdaan_menu_items` | `MenuItem[]` | `utils/menu.js`, `AdminPage`, `Cart` |
| `cart` | `CartItem[]` | `SpecialInstructions`, `Cart`, `MenuPage` |
| `order_counter` | number as string | `Cart` |
| `pending_orders` | `Order[]` | `Cart`, `PendingOrders`, `AdminPage` |
| `order_history` | `Order[]` | `AdminPage` |

```text
User      { idNumber, studentId, email, firstName, lastName, fullName, password, role: 'customer'|'admin', createdAt }
MenuItem  { id, name, description, price, image, stock }
CartItem  { id, food: MenuItem, comment, allergens: string[], quantity }
Order     { id: '#<n>', date, items: CartItem[], total, status, customerName, statusUpdatedAt? }
```

### Order status lifecycle

```text
Pending Payment ──pay──▶ Paid & Preparing ──▶ Being Prepared ──▶ Ready for Pickup ──▶ Completed
        │                                                                      
        └──────────────────────────── (admin, any time) ───────────────────────▶ Canceled
```
Completed and Canceled orders move from `pending_orders` to `order_history`.

## 6. Known Limitations

- **Not secure:** passwords are stored in plain text and role checks happen in client code. Anyone with browser dev tools can change their role. Demo use only.
- **Single device:** data lives in one browser; an admin on another device cannot see orders.
- **No user scoping:** all customers on a device see the same pending orders and history (backlog ORD-04).
- **Payment is simulated.**

## 7. Planned Evolution

1. Move direct `localStorage` access in pages into `utils/` modules (`orders.js`, `cart.js`) so storage can be swapped in one place.
2. Hash passwords (QA-03).
3. Introduce a backend API and database (QA-04). Configuration such as the API URL will come from environment variables (`REACT_APP_*`, see `.env.example`).
