# TOOLTRACK — Hardware Rental Management System

**TOOLTRACK** is a full-stack DBMS academic project designed for a single-owner hardware equipment rental shop. It prioritizes normalized **MySQL 8.0** database design, foreign-key referential integrity, ACID database transactions, automated rental and late-fee calculations, stock synchronization, and live SQL analytics.

---

## Tech Stack

- **Database:** MySQL 8.0+ (`InnoDB`, normalized 3NF schema, views, constraints, ACID transactions)
- **Backend:** Node.js + Express (`mysql2/promise`, `multer`, `cors`, `cookie-parser`, salted `scrypt` password hashing + HMAC-SHA256 tokens)
- **Frontend:** React 19 + Vite + Tailwind CSS v4 + Lucide Icons + Recharts

---

## Project Structure

```text
dbms-2/
├── database/
│   ├── schema.sql          # Complete MySQL DDL (10 tables, constraints, indexes, 3 views)
│   ├── seed.sql            # Sample academic data (admin, shop settings, categories, items, customers, rentals, returns, payments)
│   └── queries.sql         # Sample DBMS SQL queries (JOIN, GROUP BY, aggregates, subqueries, date filters, INFORMATION_SCHEMA)
├── backend/
│   ├── .env.example        # Database & server configuration template
│   ├── public/assets/      # Default local SVG illustrations & avatars
│   ├── uploads/            # Uploaded customer profile photos & hardware equipment photos
│   └── src/
│       ├── config/db.js    # MySQL connection pool & ACID transaction wrapper
│       ├── middleware/     # Admin auth guard, Multer photo upload, SQL error translator
│       ├── routes/         # REST APIs for auth, dashboard, customers, categories, items, rentals, returns, payments, analytics, settings
│       ├── services/       # Shared customer registration & profile aggregation queries
│       ├── utils/          # Atomic sequence ID generator, crypto hashing, rental/late-fee math
│       └── scripts/        # initDb.js & testWorkflow.js
└── frontend/
    ├── vite.config.js      # Vite dev proxy for /api, /uploads, /assets
    └── src/
        ├── api/            # HTTP API client
        ├── components/     # Collapsible AdminLayout, Modal, ConfirmDialog, StatusBadge
        ├── context/        # AuthContext & ToastContext
        └── pages/          # LandingPage, CustomerPortalPage, AdminLoginPage & 9 Admin Workbench pages
```

---

## Database Schema & Relationships

The relational schema in [`database/schema.sql`](./database/schema.sql) defines **10 InnoDB tables** and **3 SQL views**:

1. **`admin_users`** — Single shop administrator account (`username` and `email` `UNIQUE`, salted `scrypt` `password_hash`).
2. **`shop_settings`** — Single-row configuration (`CHECK (id = 1)`) storing shop metadata, currency symbol (`₹`), and configurable late-fee policy (`PER_DAY_PER_UNIT` or `PERCENT_OF_DAILY_RATE`).
3. **`id_sequences`** — Row-locked atomic sequence counter generating human-readable IDs (`TT-C1001`, `ITM-1001`, `RNT-2026-1001`, `PAY-2026-1001`).
4. **`customers`** — Customer contact details, profile photo path, and registration date (`customer_code` & `email` `UNIQUE`).
5. **`categories`** — Equipment categories (`name` `UNIQUE`).
6. **`items`** — Hardware equipment catalog with `total_quantity`, `available_quantity`, `daily_rate`, and status (`CHECK (available_quantity >= 0 AND available_quantity <= total_quantity)`).
7. **`rentals`** — Rental transaction header with `borrow_date`, `expected_return_date`, `rental_days`, `base_amount`, `late_fee_amount`, `total_amount`, and `rental_status`.
8. **`rental_items`** — Line items per rental storing **`daily_rate_at_booking`** so historical rentals remain accurate even if current item prices change.
9. **`returns`** — Return tracking record with `UNIQUE (rental_item_id)` enforcing a strict **1-to-1** relationship so the same borrowed item can never be returned twice. Records `actual_return_date`, `return_timing` (`EARLY`, `ON_TIME`, `OVERDUE`), and `late_fee_charged`.
10. **`payments`** — Individual customer payment receipts (`CASH`, `UPI`, `CARD`, `BANK_TRANSFER`). Only actual payments recorded here count toward shop profit.

### Key Entity Relationships

| Parent Table | Child Table | Relationship | Foreign Key Rule |
|---|---|---|---|
| `categories` | `items` | One-to-Many (1:N) | `ON DELETE RESTRICT ON UPDATE CASCADE` |
| `customers` | `rentals` | One-to-Many (1:N) | `ON DELETE RESTRICT ON UPDATE CASCADE` |
| `rentals` | `rental_items` | One-to-Many (1:N) | `ON DELETE CASCADE ON UPDATE CASCADE` |
| `items` | `rental_items` | One-to-Many (1:N) | `ON DELETE RESTRICT ON UPDATE CASCADE` |
| `rental_items` | `returns` | One-to-One (1:1 via `UNIQUE`) | `ON DELETE RESTRICT ON UPDATE CASCADE` |
| `rentals` | `payments` | One-to-Many (1:N) | `ON DELETE RESTRICT ON UPDATE CASCADE` |

### Relational Views

- `v_rental_financial_summary` — Joins `rentals`, `customers`, and aggregated `payments` to derive `amount_paid`, `outstanding_balance`, and `payment_status` (`PAID`, `PARTIALLY PAID`, `UNPAID`).
- `v_customer_summary` — Aggregates per-customer rental counts, currently borrowed quantities, overdue item counts, and pending balances without Cartesian multiplication.
- `v_rental_items_detail` — Joins `rental_items`, `rentals`, `customers`, `items`, `categories`, and `returns` for return tracking and overdue detection.

---

## Automatic Rental & Return Formulas

- **Rental Amount:**
  $$\text{Line Total} = \text{Daily Rental Rate} \times \text{Number of Rental Days} \times \text{Quantity}$$
  *(Same-day rentals count as a minimum of 1 day.)*
- **Return Classification:**
  - `actual_return_date < expected_return_date` → `EARLY`
  - `actual_return_date = expected_return_date` → `ON_TIME`
  - `actual_return_date > expected_return_date` → `OVERDUE` (automatically computes late fee from `shop_settings`)
- **ACID Transactions:** Creating rentals, processing returns, and recording payments execute inside `START TRANSACTION` / `COMMIT` / `ROLLBACK` blocks with `SELECT ... FOR UPDATE` row locking to prevent race conditions and inventory drift.

---

## Installation & Setup Instructions

### 1. Prerequisites

- **Node.js** 18+ (tested with v24.14.0) & **npm**
- **MySQL Server** 8.0+ running locally (default port `3306`)

### 2. Configure Database Connection

Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=tooltrack
JWT_SECRET=replace_with_a_strong_random_secret
FRONTEND_ORIGIN=http://localhost:5173
```

### 3. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4. Initialize Schema & Seed Data

Run the initialization script (executes `database/schema.sql` and `database/seed.sql`):

```bash
cd backend
npm run db:init
```

*(Alternatively, execute `database/schema.sql` and `database/seed.sql` directly in MySQL Workbench or `mysql` CLI.)*

### 5. Run the Application

Start the Express backend and Vite frontend in separate terminals:

```bash
# Terminal 1: Backend API (http://localhost:5000)
cd backend
npm start

# Terminal 2: Frontend App (http://localhost:5173)
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Default Academic Prototype Access

- **Customer Landing & Portal (`/`):**
  - **New Customer – Sign Up:** Creates a record in `customers` and issues a unique ID (`TT-C1006`, etc.).
  - **Existing Customer – Sign In:** Enter any seeded ID such as `TT-C1001`, `TT-C1002`, `TT-C1003`, `TT-C1004`, or `TT-C1005` (no password required).
- **Shop Administrator Login (`/admin/login`):**
  - **Username / Email:** `admin` or `admin@tooltrack.local`
  - **Password:** `admin123` *(can be changed anytime under Admin → Settings)*

---

## Automated Verification

Run the end-to-end backend + MySQL integration test suite (note: resets and re-seeds the `tooltrack` database during testing):

```bash
cd backend
npm run test:workflow
```

Explore [`database/queries.sql`](./database/queries.sql) for standalone SQL queries demonstrating `JOIN`, `GROUP BY`, `HAVING`, aggregate functions, correlated subqueries, date filtering, and `INFORMATION_SCHEMA` constraint inspection.
