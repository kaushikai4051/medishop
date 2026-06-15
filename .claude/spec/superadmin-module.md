# Specification: SuperAdmin Module
**Version**: 1.0  
**Date**: 2026-06-15  
**Status**: Draft — ready for implementation  
**Scope**: Multi-tenant SaaS layer on top of the existing MediShop Medical Inventory system

---

## 1. Background & Goal

The existing system is a single-tenant medical inventory SaaS — one `shops` row = one company, each with its own `admin` + `staff` users. All data is already scoped to `shop_id`, so the multi-tenancy data layer is solid.

The goal is to add a **SuperAdmin** tier above the existing roles so that:
- A single SuperAdmin operator can create and manage unlimited **company accounts** (each company = one `shops` row).
- Each company account is activated on a **subscription plan** (Monthly / Quarterly / Half-Yearly / Yearly / Trial).
- The company's admin user can create **staff accounts** within their plan's limits.
- SuperAdmin has a dedicated dashboard to view/manage all companies, subscriptions, and billing.

No existing company data or business logic is changed. This is a pure additive layer.

---

## 2. Current Database Schema (Baseline)

### 2.1 Existing Tables (relevant columns only)

```
users
  id              INT PK AI
  name            VARCHAR(100) NOT NULL
  email           VARCHAR(150) NOT NULL UNIQUE
  password        VARCHAR(255) NOT NULL
  phone           VARCHAR(15)
  role            ENUM('admin','staff') DEFAULT 'admin'   ← MUST CHANGE
  shop_id         INT NULL → shops.id
  is_active       BOOLEAN DEFAULT 1
  refresh_token   TEXT
  reset_password_token  VARCHAR(64)
  reset_password_expires DATETIME
  created_at      DATETIME
  updated_at      DATETIME

shops
  id              INT PK AI
  name            VARCHAR(150) NOT NULL
  address         VARCHAR(255)
  phone           VARCHAR(20)
  is_active       BOOLEAN DEFAULT 1                       ← repurpose for suspend
  created_at      DATETIME
  updated_at      DATETIME

settings          (key, value, shop_id) — per-company key-value store
suppliers         shop_id FK
products          shop_id FK
stock_batches     shop_id FK
purchase_orders   shop_id FK
stock_receipts    shop_id FK
invoices          shop_id FK
purchase_order_items  (no shop_id — scoped via purchase_order)
stock_receipt_items   (no shop_id — scoped via stock_receipt)
invoice_items         (no shop_id — scoped via invoice)
categories        (global, no shop_id)
```

### 2.2 Key Observations

| Observation | Impact on Design |
|---|---|
| `users.role` is `ENUM('admin','staff')` | Must ALTER to add `'superadmin'` |
| SuperAdmin belongs to no shop | `users.shop_id = NULL` when `role = 'superadmin'` |
| `shops` has no email, no subscription link, no created-by | Need to ADD columns to `shops` |
| Subscription plan limits (max staff, max products) must be enforced at API | Add to `shops` as denormalized snapshot for fast auth checks |
| No `subscription_plans` table | CREATE new |
| No `company_subscriptions` table | CREATE new |

---

## 3. New Database Objects

### 3.1 `subscription_plans` (new table)

Defines the catalog of available plans. Managed by SuperAdmin.

```sql
CREATE TABLE subscription_plans (
  id                INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,               -- 'Monthly', 'Quarterly', etc.
  code              VARCHAR(30)  NOT NULL UNIQUE,        -- 'monthly', 'quarterly', 'half_yearly', 'yearly', 'trial'
  duration_months   TINYINT      NOT NULL,               -- 1, 3, 6, 12, 0 (trial = 0 → use duration_days)
  duration_days     SMALLINT     NOT NULL DEFAULT 0,     -- for trial-only: e.g. 14
  price             DECIMAL(10,2) NOT NULL DEFAULT 0.00, -- 0 for trial
  max_staff_users   SMALLINT     NOT NULL DEFAULT 5,     -- max staff the company can create
  max_products      INT          NOT NULL DEFAULT 500,   -- max products in catalog
  features          JSON         NULL,                   -- e.g. {"pdf_export":true,"email_reports":false}
  is_active         BOOLEAN      NOT NULL DEFAULT 1,     -- can be hidden without deleting
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

**Seed rows:**

| code | name | duration_months | duration_days | price (₹) | max_staff | max_products |
|---|---|---|---|---|---|---|
| trial | Trial | 0 | 14 | 0.00 | 2 | 50 |
| monthly | Monthly | 1 | 0 | 999.00 | 5 | 500 |
| quarterly | Quarterly | 3 | 0 | 2699.00 | 10 | 1000 |
| half_yearly | Half-Yearly | 6 | 0 | 4999.00 | 15 | 2000 |
| yearly | Yearly | 12 | 0 | 8999.00 | 25 | 5000 |

---

### 3.2 `company_subscriptions` (new table)

One row per subscription period per company. A company can have multiple rows over time (renewal history). Only one row per company is `status = 'active'` at any point.

```sql
CREATE TABLE company_subscriptions (
  id                  INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  shop_id             INT           NOT NULL,
  plan_id             INT           NOT NULL,
  status              ENUM('trial','active','expired','suspended','cancelled')
                                    NOT NULL DEFAULT 'trial',
  starts_at           DATE          NOT NULL,
  expires_at          DATE          NOT NULL,
  amount_paid         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payment_reference   VARCHAR(100)  NULL,               -- cheque/UPI/txn ID
  notes               TEXT          NULL,               -- superadmin notes
  created_by          INT           NOT NULL,           -- FK → users.id (superadmin)
  created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_cs_shop   FOREIGN KEY (shop_id)    REFERENCES shops(id)                ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cs_plan   FOREIGN KEY (plan_id)    REFERENCES subscription_plans(id)   ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cs_admin  FOREIGN KEY (created_by) REFERENCES users(id)                ON UPDATE CASCADE ON DELETE RESTRICT,

  INDEX idx_cs_shop_status   (shop_id, status),
  INDEX idx_cs_expires       (expires_at),
  INDEX idx_cs_status        (status)
);
```

**Business rules:**
- On company creation, a row is always inserted (at minimum with `plan = trial`).
- When SuperAdmin renews/upgrades, a new row is inserted with the new plan; the old row is updated to `expired`.
- `status = 'suspended'` = SuperAdmin manually froze the account (non-payment, abuse, etc.).
- `status = 'expired'` = `expires_at < TODAY` — set by a daily cron job.

---

### 3.3 ALTER SCRIPTS — Existing Tables

#### 3.3.1 `users` table — add `superadmin` role

```sql
-- Step 1: Change ENUM to include superadmin
ALTER TABLE users
  MODIFY COLUMN role ENUM('superadmin', 'admin', 'staff') NOT NULL DEFAULT 'admin';

-- Verification:
-- SELECT COLUMN_TYPE FROM information_schema.COLUMNS
--   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'role';
-- Expected: enum('superadmin','admin','staff')
```

**Impact:** Zero — existing `'admin'` and `'staff'` values are valid in the new ENUM. No data migration needed.

---

#### 3.3.2 `shops` table — add company-level metadata

```sql
-- Add email contact for the company (used for subscription renewal reminders)
ALTER TABLE shops
  ADD COLUMN email VARCHAR(150) NULL AFTER phone;

-- Add superadmin who originally created this company account
ALTER TABLE shops
  ADD COLUMN created_by INT NULL
  AFTER is_active;

ALTER TABLE shops
  ADD CONSTRAINT fk_shops_created_by
    FOREIGN KEY (created_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE SET NULL;

-- Denormalized subscription snapshot for fast middleware checks
-- (Avoids a JOIN on every authenticated request to look up subscription status)
ALTER TABLE shops
  ADD COLUMN subscription_status
    ENUM('trial','active','expired','suspended','cancelled')
    NOT NULL DEFAULT 'trial'
  AFTER created_by;

ALTER TABLE shops
  ADD COLUMN subscription_expires_at DATE NULL
  AFTER subscription_status;

-- Plan limits snapshot (copied from subscription_plans at activation time)
ALTER TABLE shops
  ADD COLUMN max_staff_users SMALLINT NOT NULL DEFAULT 2
  AFTER subscription_expires_at;

ALTER TABLE shops
  ADD COLUMN max_products INT NOT NULL DEFAULT 50
  AFTER max_staff_users;

-- Index for fast lookups
ALTER TABLE shops
  ADD INDEX idx_shops_subscription_status (subscription_status),
  ADD INDEX idx_shops_expires (subscription_expires_at);
```

**Impact:** All new columns are `NULL` or have defaults. Existing rows get:
- `email = NULL`
- `created_by = NULL` (pre-superadmin era companies)
- `subscription_status = 'trial'`
- `subscription_expires_at = NULL`
- `max_staff_users = 2`
- `max_products = 50`

After ALTER, run a one-time backfill for any existing company:
```sql
-- Backfill existing shops as 'active' with a grace period
UPDATE shops
SET subscription_status = 'active',
    subscription_expires_at = DATE_ADD(CURDATE(), INTERVAL 1 YEAR),
    max_staff_users = 25,
    max_products = 5000
WHERE is_active = 1;
```

---

#### 3.3.3 Summary of All Database Changes

| Change | Type | Table | Notes |
|---|---|---|---|
| Add `superadmin` to role ENUM | ALTER | `users` | Non-breaking |
| Add `email` | ALTER | `shops` | Nullable |
| Add `created_by` (FK→users) | ALTER | `shops` | Nullable |
| Add `subscription_status` ENUM | ALTER | `shops` | Default `trial` |
| Add `subscription_expires_at` DATE | ALTER | `shops` | Nullable |
| Add `max_staff_users` SMALLINT | ALTER | `shops` | Default 2 |
| Add `max_products` INT | ALTER | `shops` | Default 50 |
| CREATE `subscription_plans` | CREATE | — | New table |
| CREATE `company_subscriptions` | CREATE | — | New table |
| Seed `subscription_plans` | INSERT | `subscription_plans` | 5 rows |
| Backfill existing shops | UPDATE | `shops` | One-time |
| Seed superadmin user | INSERT | `users` | 1 row, role=superadmin |

**No existing tables are dropped. No columns are removed. No foreign keys on business data are touched.**

---

## 4. Role Hierarchy & Permissions

```
superadmin  (shop_id = NULL)
│   Can: manage all shops, create/suspend/renew subscriptions,
│        create the first admin user for a company
│   Cannot: access any company's business data (products, invoices, etc.)
│
└── admin  (shop_id = X)
    │   Can: manage their own company data, create/deactivate staff
    │   Cannot: see other companies, change subscription
    │
    └── staff  (shop_id = X)
            Can: operate daily business (billing, stock)
            Cannot: manage users, view reports, change settings (role-based)
```

---

## 5. API Endpoints — SuperAdmin

All under prefix `/api/superadmin/`. Protected by a new `requireSuperAdmin` middleware (checks `req.user.role === 'superadmin'`).

### 5.1 Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/login` | Shared login — superadmin receives an access token like any user |

### 5.2 Companies (Shops)
| Method | Path | Description |
|---|---|---|
| GET | `/api/superadmin/companies` | List all companies with subscription status, pagination |
| POST | `/api/superadmin/companies` | Create new company + first admin user + first subscription |
| GET | `/api/superadmin/companies/:id` | Get company detail + subscription history |
| PUT | `/api/superadmin/companies/:id` | Update company info (name, address, email, phone) |
| PUT | `/api/superadmin/companies/:id/suspend` | Suspend company (blocks all company user logins) |
| PUT | `/api/superadmin/companies/:id/activate` | Re-activate a suspended company |

### 5.3 Subscriptions
| Method | Path | Description |
|---|---|---|
| GET | `/api/superadmin/plans` | List all subscription plans |
| POST | `/api/superadmin/companies/:id/subscriptions` | Add/renew subscription for a company |
| GET | `/api/superadmin/companies/:id/subscriptions` | Full subscription history for a company |
| PUT | `/api/superadmin/subscriptions/:subId/cancel` | Cancel a subscription |

### 5.4 Dashboard
| Method | Path | Description |
|---|---|---|
| GET | `/api/superadmin/dashboard` | Counts: total companies, active/trial/expired/suspended, revenue summary |
| GET | `/api/superadmin/expiring-soon` | Companies whose subscription expires within N days |

---

## 6. Request / Response Shapes

### 6.1 POST `/api/superadmin/companies` — Create Company

**Request body:**
```json
{
  "company": {
    "name": "Green Valley Pharmacy",
    "address": "123 Main Street, Pune",
    "phone": "9876543210",
    "email": "owner@greenvalley.com"
  },
  "admin": {
    "name": "Dr. Ramesh Kumar",
    "email": "admin@greenvalley.com",
    "password": "Secure@123",
    "phone": "9876543211"
  },
  "subscription": {
    "plan_code": "monthly",
    "starts_at": "2026-06-15",
    "amount_paid": 999.00,
    "payment_reference": "UPI-TXN-20260615-001",
    "notes": "Onboarded via phone call"
  }
}
```

**Atomic transaction:**
1. INSERT into `shops` (create company)
2. INSERT into `users` (admin user, role=`admin`, shop_id=new shop)
3. INSERT into `company_subscriptions`
4. UPDATE `shops` SET subscription_status, subscription_expires_at, max_staff_users, max_products (from plan)
5. INSERT default `settings` rows for the new shop

**Response (201):**
```json
{
  "company": { "id": 5, "name": "Green Valley Pharmacy", ... },
  "admin": { "id": 12, "email": "admin@greenvalley.com", "role": "admin" },
  "subscription": { "id": 3, "plan": "Monthly", "expires_at": "2026-07-15", "status": "active" }
}
```

### 6.2 POST `/api/superadmin/companies/:id/subscriptions` — Renew/Upgrade

**Request body:**
```json
{
  "plan_code": "yearly",
  "starts_at": "2026-07-16",
  "amount_paid": 8999.00,
  "payment_reference": "CHQ-0042",
  "notes": "Upgraded from monthly"
}
```

**Atomic transaction:**
1. UPDATE current `active` subscription row → `expired`
2. INSERT new `company_subscriptions` row
3. UPDATE `shops` snapshot columns

### 6.3 GET `/api/superadmin/companies` — List

**Query params:** `page`, `limit`, `status` (active/trial/expired/suspended), `search`

**Response:**
```json
{
  "total": 42,
  "page": 1,
  "limit": 20,
  "data": [
    {
      "id": 1,
      "name": "Green Valley Pharmacy",
      "email": "owner@greenvalley.com",
      "subscription_status": "active",
      "subscription_expires_at": "2027-06-15",
      "plan_name": "Yearly",
      "staff_count": 3,
      "max_staff_users": 25,
      "admin_email": "admin@greenvalley.com",
      "created_at": "2026-06-15"
    }
  ]
}
```

### 6.4 GET `/api/superadmin/dashboard`

**Response:**
```json
{
  "summary": {
    "total_companies": 42,
    "active": 35,
    "trial": 4,
    "expired": 2,
    "suspended": 1
  },
  "revenue": {
    "this_month": 24975.00,
    "total_all_time": 198450.00
  },
  "expiring_soon": [
    { "id": 7, "name": "City Med Store", "expires_at": "2026-06-20", "plan": "Monthly" }
  ]
}
```

---

## 7. Middleware Changes

### 7.1 New: `requireSuperAdmin`

```js
// backend/middleware/requireSuperAdmin.js
module.exports = (req, res, next) => {
  if (req.user?.role !== 'superadmin') {
    return res.status(403).json({ message: 'SuperAdmin access required' });
  }
  next();
};
```

### 7.2 Modified: `authenticate`

No change to the middleware itself. The `User.findByPk` already returns `role` and `shop_id`. SuperAdmin will have `shop_id = null` and `role = 'superadmin'`.

### 7.3 New: `checkSubscription`

Applied to all existing company routes (after `authenticate`). Blocks access if the company's subscription is `expired` or `suspended`.

```js
// backend/middleware/checkSubscription.js
module.exports = (req, res, next) => {
  if (req.user.role === 'superadmin') return next(); // superadmin bypasses
  const shop = req.user.shop; // requires shop eager-loaded in authenticate, OR:
  // Quick version: re-fetch shop.subscription_status from DB
  // Optimized version: include Shop in authenticate's findByPk and cache on req.shop
  if (['expired', 'suspended'].includes(req.user.shop?.subscription_status)) {
    return res.status(403).json({
      message: 'Your subscription has expired. Please contact support.',
      code: 'SUBSCRIPTION_EXPIRED',
    });
  }
  next();
};
```

Apply in `server.js` to all protected business routes:
```js
app.use('/api/products',        authenticate, checkSubscription, require('./routes/products'));
app.use('/api/invoices',        authenticate, checkSubscription, require('./routes/invoices'));
// ... all other business routes
```

### 7.4 Modified: `requireAdmin`

No change needed. SuperAdmin will not access company-level routes directly.

---

## 8. Plan Limit Enforcement

Two limits must be enforced at API level:

### 8.1 Staff User Limit

In `userController.create` (POST `/api/users`):
```js
// Before creating a new staff user:
const currentStaffCount = await User.count({
  where: { shop_id: req.user.shop_id, role: 'staff', is_active: true }
});
const shop = await Shop.findByPk(req.user.shop_id, { attributes: ['max_staff_users'] });
if (currentStaffCount >= shop.max_staff_users) {
  return res.status(403).json({
    message: `Your plan allows a maximum of ${shop.max_staff_users} staff accounts. Please upgrade your subscription.`,
    code: 'STAFF_LIMIT_REACHED',
  });
}
```

### 8.2 Product Limit

In `productController.create` (POST `/api/products`):
```js
const currentProductCount = await Product.count({
  where: { shop_id: req.user.shop_id, is_active: true }
});
const shop = await Shop.findByPk(req.user.shop_id, { attributes: ['max_products'] });
if (currentProductCount >= shop.max_products) {
  return res.status(403).json({
    message: `Your plan allows a maximum of ${shop.max_products} products. Please upgrade your subscription.`,
    code: 'PRODUCT_LIMIT_REACHED',
  });
}
```

---

## 9. Frontend — SuperAdmin UI

SuperAdmin has a completely separate frontend view with its own layout. Two approaches:

**Option A (Recommended):** Same React app, separate route group `/superadmin/*`, separate AppShell for superadmin.
**Option B:** Separate Vite app deployed at `/admin` subdomain.

### 9.1 Recommended Route Structure (Option A)

```
/login                       → existing LoginPage (superadmin logs in here too)
/superadmin/dashboard        → SuperAdminDashboard
/superadmin/companies        → CompaniesListPage
/superadmin/companies/new    → CreateCompanyPage
/superadmin/companies/:id    → CompanyDetailPage (subscriptions, users list)
/superadmin/plans            → PlansPage (view/manage subscription plans)
```

### 9.2 SuperAdmin Route Guard

```jsx
function SuperAdminRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'superadmin' ? children : <Navigate to="/dashboard" replace />;
}
```

### 9.3 Pages

| Page | Key Components |
|---|---|
| SuperAdminDashboard | Summary cards (total companies, active/expired/trial), expiring-soon table, monthly revenue |
| CompaniesListPage | Searchable/filterable table, status badges, quick actions (suspend/activate) |
| CreateCompanyPage | Two-section form: Company Info + Admin Account + Subscription selection |
| CompanyDetailPage | Company info panel, current subscription card, subscription history table, users list (read-only) |
| PlansPage | Plan cards with pricing and limits, toggle active/inactive |

---

## 10. Subscription Expiry Automation

A scheduled job (Node.js cron or OS cron calling a script) should run daily to expire subscriptions:

```js
// backend/jobs/expireSubscriptions.js
const { Op } = require('sequelize');
const { Shop, CompanySubscription } = require('../models');

async function expireSubscriptions() {
  const today = new Date().toISOString().slice(0, 10);

  // Find subscriptions that have passed their expiry date
  const expired = await CompanySubscription.findAll({
    where: {
      status: ['active', 'trial'],
      expires_at: { [Op.lt]: today },
    },
  });

  for (const sub of expired) {
    await sub.update({ status: 'expired' });
    await Shop.update(
      { subscription_status: 'expired' },
      { where: { id: sub.shop_id } }
    );
  }

  console.log(`[expireSubscriptions] Expired ${expired.length} subscriptions on ${today}`);
}

module.exports = expireSubscriptions;
```

---

## 11. Implementation Order

The following sequence avoids breaking any existing functionality:

| Phase | Task | Risk |
|---|---|---|
| **Phase 1** | Run ALTER scripts (Section 3.3) | Low — additive only |
| **Phase 2** | Seed `subscription_plans` table | None |
| **Phase 3** | Backfill existing `shops` rows (subscription_status=active, limits=yearly plan) | Low |
| **Phase 4** | Seed superadmin user in `users` table | None |
| **Phase 5** | Add `requireSuperAdmin` middleware | None |
| **Phase 6** | Add `checkSubscription` middleware + wire into server.js | Low — test existing routes |
| **Phase 7** | Backend: superadmin routes + controllers | None — new routes |
| **Phase 8** | Backend: enforce plan limits in userController + productController | Low — new guard logic |
| **Phase 9** | Frontend: SuperAdminRoute guard in App.jsx | None — new routes |
| **Phase 10** | Frontend: SuperAdmin pages (Dashboard → Companies → Create → Detail) | None — new pages |
| **Phase 11** | Expiry cron job | None |
| **Phase 12** | QA: create a company, log in as admin, create staff, hit staff limit, expire sub, verify block | — |

---

## 12. New Sequelize Migration Files (to be created)

| File | Action |
|---|---|
| `018-alter-users-add-superadmin-role.js` | ALTER users.role ENUM |
| `019-alter-shops-add-subscription-columns.js` | ALTER shops — add email, created_by, subscription_status, subscription_expires_at, max_staff_users, max_products |
| `020-create-subscription-plans.js` | CREATE TABLE + seed 5 plan rows |
| `021-create-company-subscriptions.js` | CREATE TABLE with FKs and indexes |

---

## 13. New Files to Create

### Backend
```
backend/
  middleware/
    requireSuperAdmin.js
    checkSubscription.js
  models/
    SubscriptionPlan.js
    CompanySubscription.js
  controllers/
    superAdminController.js     (companies CRUD + dashboard)
    subscriptionController.js   (subscription create/renew/cancel)
  routes/
    superadmin.js
  jobs/
    expireSubscriptions.js
  migrations/
    018-alter-users-add-superadmin-role.js
    019-alter-shops-add-subscription-columns.js
    020-create-subscription-plans.js
    021-create-company-subscriptions.js
  seeders/
    002-subscription-plans.js
    003-superadmin-user.js
```

### Frontend
```
frontend/src/
  components/
    SuperAdmin/
      SuperAdminShell.jsx        (sidebar + layout for superadmin)
      SuperAdminDashboard.jsx
      CompaniesListPage.jsx
      CreateCompanyPage.jsx
      CompanyDetailPage.jsx
      PlansPage.jsx
```

---

## 14. Security Notes

- SuperAdmin credentials must have a strong password (enforce ≥12 chars in the seed / UI).
- SuperAdmin access token carries `role: 'superadmin'` in the JWT payload — `requireSuperAdmin` verifies this without a DB round trip.
- SuperAdmin cannot read or write any company's business data (products, invoices, stock). Routes under `/api/superadmin/` only touch `shops`, `users` (metadata only), `company_subscriptions`, and `subscription_plans`.
- If `shop_id = null` reaches any existing business controller, the query will return empty (because `WHERE shop_id = null` matches nothing). Belt-and-suspenders safety.
- Add `express-rate-limit` to `/api/superadmin/` routes (same as auth routes — CRITICAL finding from code review).

---

## 15. Open Questions (resolve before implementation)

| # | Question | Default assumption |
|---|---|---|
| Q1 | Can a company have multiple admin users? | Yes — existing design allows it. Plan limits apply to staff only. |
| Q2 | Should superadmin be able to reset an admin user's password? | Yes — add `PUT /api/superadmin/companies/:id/users/:userId/reset-password` |
| Q3 | Should subscription renewal extend from expiry date or today? | From `expires_at` if still active; from today if already expired |
| Q4 | Should `trial` companies be blocked from features or just have lower limits? | Lower limits only — same features, smaller caps |
| Q5 | Do we need invoice/payment receipts for subscriptions emailed to admin? | Out of scope for v1 — note for v2 |
| Q6 | Should superadmin be able to impersonate an admin for support? | Out of scope for v1 |
