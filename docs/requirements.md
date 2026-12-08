# Palit Daan — Requirements & Feature Backlog

## 1. Project Summary

**Palit Daan** ("buy along the way") is a web-based canteen pre-order system. Students and staff browse the canteen menu, add food with special instructions and allergen notes, place an order ahead of time, pay, and pick it up when it is ready — instead of queueing during short breaks. Canteen administrators manage incoming orders and menu stock from an admin panel.

## 2. Problem Statement

During peak hours (breaks between classes), canteen queues are long, popular items run out without warning, and special requests (e.g. "no onions", nut allergies) are often miscommunicated verbally. Customers waste break time waiting, and canteen staff cannot see demand ahead of time.

## 3. Target Users

| User | Description | Main goals |
| --- | --- | --- |
| **Customer** (student / staff) | Registered with a school ID number | See what is available, order quickly, communicate allergens, know when food is ready |
| **Canteen Admin** | Canteen staff or manager | See incoming orders, update their status, keep menu stock accurate, add new items |

## 4. Core Use Cases

1. A customer registers with their ID number and email, then logs in.
2. A customer browses the menu and sees which items are in stock.
3. A customer adds an item with special instructions and allergen flags to the cart.
4. A customer adjusts quantities and places the order; stock is checked and deducted.
5. A customer pays for a pending order and tracks its status until pickup.
6. A customer reviews past orders and receipts.
7. An admin updates order status (Pending Payment → Paid & Preparing → Being Prepared → Ready for Pickup → Completed / Canceled).
8. An admin restocks existing items and adds new menu items.

## 5. Epics

| Epic ID | Epic / Module | Description |
| --- | --- | --- |
| AUTH | Accounts & Authentication | Registration, login, logout, sessions and role-based access |
| MENU | Menu & Inventory | Browsing the menu, stock levels, admin menu management |
| CART | Cart & Ordering | Special instructions, cart management, order placement |
| ORD | Order Tracking & Management | Pending orders, payment, status updates, history and receipts |
| PROF | Profile & Dashboard | Customer dashboard and profile settings |
| QA | Quality, Security & DevOps | Tests, documentation, secure storage, future backend |

## 6. Feature Backlog

Priority uses **MoSCoW**: **M** = Must have, **S** = Should have, **C** = Could have, **W** = Won't have (this release).
Status reflects the current state of the repository (`main`).

### EPIC AUTH — Accounts & Authentication

#### AUTH-01 — Customer registration (M) — *Implemented*
- **User story:** As a customer, I want to create an account using my ID number and email so that my orders are linked to me.
- **Acceptance criteria:**
  - All required fields (ID number, email, first/last name, password) must be filled, otherwise an error is shown.
  - Password must be 8–64 characters with an uppercase letter, a lowercase letter, a number and a symbol, no spaces, must not contain the ID number, and must match the confirmation field. The form shows each rule live and enables Sign up only when all pass; the server checks the rules again in Appwrite mode.
  - Duplicate ID numbers or emails are rejected with a clear message.
  - On success the user can log in with the new credentials.
- **Dependencies:** none
- **Tasks:** sign-up form UI · validation in `registerUser` · duplicate checks · unit tests

#### AUTH-02 — User login (M) — *Implemented*
- **User story:** As a registered user, I want to log in with my ID number and password so that I can access my orders.
- **Acceptance criteria:**
  - Unknown ID shows "Student ID not found"; wrong password shows "Incorrect password".
  - Successful login stores the session and redirects to the dashboard (customer) or admin panel (admin).
- **Dependencies:** AUTH-01
- **Tasks:** login form UI · `loginUser` · session storage · redirect by role · unit tests

#### AUTH-03 — Logout and session handling (M) — *Implemented*
- **User story:** As a user, I want to log out so that others on a shared device cannot use my account.
- **Acceptance criteria:**
  - Clicking Logout clears the stored session and returns to the login page.
  - After logout, `getCurrentUser()` returns `null`.
- **Dependencies:** AUTH-02

#### AUTH-04 — Role-based access to the admin panel (M) — *Implemented*
- **User story:** As a canteen admin, I want the admin panel restricted to admin accounts so that customers cannot change orders or stock.
- **Acceptance criteria:**
  - Non-admin users visiting `/admin` are redirected to `/login`.
  - The sidebar shows admin links only for admin accounts.
- **Dependencies:** AUTH-02

### EPIC MENU — Menu & Inventory

#### MENU-01 — Browse menu with stock availability (M) — *Implemented*
- **User story:** As a customer, I want to see menu items with prices, images and stock so that I know what I can order.
- **Acceptance criteria:**
  - Every item shows name, description, price and image.
  - Out-of-stock items cannot be ordered.
  - Default menu is seeded on first load.
- **Dependencies:** none

#### MENU-02 — Admin: add a menu item (M) — *Implemented*
- **User story:** As an admin, I want to add new menu items so that the menu reflects what the canteen sells today.
- **Acceptance criteria:**
  - Name, description, price and starting stock are required; image URL is optional.
  - Price and stock must be valid non-negative numbers.
  - The new item appears immediately on the customer menu.
- **Dependencies:** AUTH-04, MENU-01

#### MENU-03 — Admin: restock items (M) — *Implemented*
- **User story:** As an admin, I want to add stock to an existing item so that customers can order it again.
- **Acceptance criteria:**
  - Restock quantity must be a positive whole number.
  - The updated stock is shown on both the admin panel and the menu.
- **Dependencies:** AUTH-04, MENU-01

#### MENU-04 — Admin: edit / remove menu items (S) — *Not started*
- **User story:** As an admin, I want to edit prices and remove discontinued items so that the menu stays accurate.
- **Acceptance criteria:**
  - Admin can change name, description, price and image of an existing item.
  - Admin can remove an item; it no longer appears on the menu.
- **Dependencies:** MENU-02

### EPIC CART — Cart & Ordering

#### CART-01 — Special instructions and allergen notes (M) — *Implemented*
- **User story:** As a customer, I want to add instructions and flag allergens (nuts, dairy, eggs, others) so that the canteen prepares my food safely.
- **Acceptance criteria:**
  - Customer can enter free-text instructions and tick allergen checkboxes.
  - Confirming adds the item to the cart with those notes attached.
  - Notes are shown in the cart, the order and the admin panel.
- **Dependencies:** MENU-01

#### CART-02 — Manage cart (M) — *Implemented*
- **User story:** As a customer, I want to change quantities and remove items so that I order exactly what I want.
- **Acceptance criteria:**
  - +/− buttons change quantity; quantity never goes below 1.
  - Remove deletes the item; the total updates immediately.
  - Empty cart shows a "Go to Menu" prompt.
- **Dependencies:** CART-01

#### CART-03 — Place order with stock check (M) — *Implemented*
- **User story:** As a customer, I want to place my order and have stock reserved so that my food is not sold out by the time I pick it up.
- **Acceptance criteria:**
  - If any item has insufficient stock, the order is blocked with a message naming the item.
  - On success stock is deducted, a sequential order number is generated, the cart is cleared, and the order appears in Pending Orders with status *Pending Payment*.
- **Dependencies:** CART-02, MENU-01

### EPIC ORD — Order Tracking & Management

#### ORD-01 — Pending orders and payment (M) — *Implemented (simulated payment)*
- **User story:** As a customer, I want to see my active orders and pay for them so that the canteen starts preparing my food.
- **Acceptance criteria:**
  - Pending orders list shows order number, date, items, total and status.
  - "Pay" on a *Pending Payment* order changes status to *Paid & Preparing*.
- **Dependencies:** CART-03

#### ORD-02 — Admin: manage order status (M) — *Implemented*
- **User story:** As an admin, I want to change an order's status so that customers know when their food is ready.
- **Acceptance criteria:**
  - Admin can set any of: Pending Payment, Paid & Preparing, Being Prepared, Ready for Pickup, Completed, Canceled.
  - Completed or Canceled orders move from pending to order history.
- **Dependencies:** AUTH-04, ORD-01

#### ORD-03 — Order history and receipt (S) — *Implemented*
- **User story:** As a customer, I want to view past orders and a receipt so that I can track my spending.
- **Acceptance criteria:**
  - History lists closed orders with status badge and total.
  - Selecting an order opens a receipt with items, instructions and total.
- **Dependencies:** ORD-02

#### ORD-04 — Orders scoped to the logged-in customer (S) — *Partial: done in Appwrite mode (row permissions), not in offline mode*
- **User story:** As a customer on a shared device, I want to see only my own orders so that my order data stays private.
- **Acceptance criteria:**
  - Each order stores the customer's ID number.
  - Pending Orders and Order History only show the current user's orders; admins see all.
- **Dependencies:** AUTH-02, CART-03

### EPIC PROF — Profile & Dashboard

#### PROF-01 — Customer dashboard (S) — *Implemented*
- **User story:** As a customer, I want the whole menu and my previous purchases on the dashboard so that I can order quickly without extra clicks.
- **Acceptance criteria:** Dashboard shows a greeting, a cart shortcut, every menu item with stock and an "Ibutang sa cart" button, and a "Palit ka ani ug balik?" section listing up to 4 items from past orders (most recent first, only items still on the menu). Logout is in the top bar beside Profile.
- **Dependencies:** MENU-01

#### PROF-02 — Profile settings (S) — *Implemented*
- **User story:** As a user, I want to view and update my personal information so that my account details are correct.
- **Acceptance criteria:**
  - Profile shows name, ID number and email.
  - Saved changes persist after logging out and back in. ID number cannot be changed.
- **Dependencies:** AUTH-02

### EPIC QA — Quality, Security & DevOps

#### QA-01 — Automated tests for core logic (M) — *In progress*
- **User story:** As a developer, I want automated tests for authentication and menu logic so that changes don't silently break ordering.
- **Acceptance criteria:** `npm test` passes; registration, login, logout and menu seeding are covered.
- **Dependencies:** AUTH-01, AUTH-02, MENU-01

#### QA-02 — Project documentation & conventions (M) — *In progress*
- **User story:** As a team member, I want documented requirements, architecture, roles and contribution rules so that everyone works the same way.
- **Acceptance criteria:** README, CONTRIBUTING, `docs/requirements.md`, `docs/architecture.md`, `docs/team-roles.md` exist and are current.
- **Dependencies:** none

#### QA-03 — Hash stored passwords (S) — *Implemented in Appwrite mode (Appwrite Auth); offline mode still plain text*
- **User story:** As a user, I want my password not stored in plain text so that it is not exposed if the device is shared.
- **Acceptance criteria:** Passwords are stored as salted hashes; login compares hashes; existing demo accounts still work.
- **Dependencies:** AUTH-01, AUTH-02

#### QA-04 — Backend REST API and database (S) — *Implemented (Appwrite)*
- **User story:** As the canteen, I want orders stored on a server so that staff see orders placed from any device.
- **Acceptance criteria:**
  - With Appwrite configured, users, menu and orders are stored in a database and accessed through a REST API; local storage holds only the cart and a session cache.
  - Passwords are handled by Appwrite Auth.
  - Appwrite permissions and the api function stop customers from reading other customers' orders or changing menu items, stock, prices or roles.
  - Without Appwrite settings the app still runs in offline demo mode.
- **Dependencies:** all M features
- **Implementation:** `appwrite/setup.mjs`, `appwrite/functions/api/`, `src/lib/appwriteClient.js`, `src/utils/`. See `docs/architecture.md`.

## 7. Backlog Summary

| ID | Feature | Epic | Priority | Status |
| --- | --- | --- | --- | --- |
| AUTH-01 | Customer registration | AUTH | M | Implemented |
| AUTH-02 | User login | AUTH | M | Implemented |
| AUTH-03 | Logout and session handling | AUTH | M | Implemented |
| AUTH-04 | Role-based admin access | AUTH | M | Implemented |
| MENU-01 | Browse menu with stock | MENU | M | Implemented |
| MENU-02 | Admin: add menu item | MENU | M | Implemented |
| MENU-03 | Admin: restock items | MENU | M | Implemented |
| MENU-04 | Admin: edit / remove items | MENU | S | Not started |
| CART-01 | Special instructions & allergens | CART | M | Implemented |
| CART-02 | Manage cart | CART | M | Implemented |
| CART-03 | Place order with stock check | CART | M | Implemented |
| ORD-01 | Pending orders & payment | ORD | M | Implemented |
| ORD-02 | Admin: manage order status | ORD | M | Implemented |
| ORD-03 | Order history & receipt | ORD | S | Implemented |
| ORD-04 | Orders scoped to customer | ORD | S | Partial (Appwrite mode) |
| PROF-01 | Customer dashboard | PROF | S | Implemented |
| PROF-02 | Profile settings | PROF | S | Implemented |
| QA-01 | Automated tests | QA | M | In progress |
| QA-02 | Documentation & conventions | QA | M | In progress |
| QA-03 | Hash stored passwords | QA | S | Implemented (Appwrite mode) |
| QA-04 | Backend REST API & database | QA | S | Implemented |

**Totals:** 6 epics, 21 features.

## 8. MVP Scope

The **first working release** is a front-end demo that a canteen could trial on a single kiosk/device. It includes all **Must have** features:


**Rationale:** these cover the complete ordering loop — register → log in → browse → customise → order → pay → admin prepares → pickup — plus enough testing and documentation to work as a team.

**Deferred after MVP:** MENU-04, and the offline-mode parts of ORD-04 and QA-03. QA-04 (Appwrite backend) was brought forward so the app can be used from multiple devices.

## 9. Non-Functional Requirements

- Runs in current Chrome, Edge and Firefox; usable at 1280px desktop width.
- Pages load in under 2 seconds on a typical school network.
- No real secrets or real customer data are committed to the repository.
- Demo credentials are clearly labelled as non-production.
