# Medical Inventory Management System

A full-stack web application for independent pharmacies and medical shops to manage inventory, billing, purchase orders, batch tracking, and reporting — with FEFO stock allocation and role-based access control.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Key Design Decisions](#key-design-decisions)

---

## Overview

Medical Inventory is a multi-shop pharmacy management system built for shop owners, managers, and billing staff. It tracks products through their full lifecycle — from supplier purchase orders to patient invoices — while enforcing **FEFO (First-Expiry-First-Out)** stock allocation to minimize expired-medicine waste.

Each shop registers independently and manages its own data. Admins control staff accounts; staff create invoices and manage stock.

---

## Features

| Feature | Description |
|---|---|
| **Product Catalog** | Add/edit products with SKU, category, supplier, pricing, GST, reorder levels |
| **Supplier Management** | Track suppliers with activate/deactivate toggle; filter by Active / Inactive / All |
| **Purchase Orders** | Create POs, mark as sent/received, atomically receive stock into batches |
| **Batch Tracking** | Each stock receipt creates a batch with expiry date, cost price, and remaining quantity. Batches can be edited for data corrections (number, dates, cost, quantities). |
| **Point of Sale (POS)** | Shopping cart with FEFO batch allocation, discounts, multiple payment methods |
| **Invoice Management** | Dedicated Invoices list with search (invoice #, date range, payment method, status), paginated view, cancel, and duplicate-watermarked reprint |
| **Inventory Alerts** | Real-time sidebar badges and dashboard alerts for low stock, near-expiry, and expired items |
| **Reports** | Sales reports, expiry reports, low-stock analysis, stock valuation; CSV export |
| **User Management** | Admin-only CRUD for staff accounts per shop |
| **Settings** | Near-expiry alert threshold, password management |
| **Multi-Shop** | Self-serve shop registration; each shop's data is fully isolated |

---

## Tech Stack

### Backend
- **Runtime:** Node.js
- **Framework:** Express.js v5
- **ORM:** Sequelize v6 (MySQL2)
- **Database:** MySQL
- **Auth:** JWT (access token in-memory, refresh token in httpOnly cookie)
- **PDF Generation:** PDFKit
- **CSV Export:** json2csv
- **Validation:** express-validator

### Frontend
- **Framework:** React 19 (Vite)
- **Routing:** React Router v7
- **Styling:** Tailwind CSS v4
- **State Management:** Zustand
- **HTTP Client:** Axios (with auto-refresh interceptor)
- **Charts:** Recharts
- **Notifications:** React Hot Toast
- **Date Utilities:** date-fns

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (React SPA)                  │
│  Zustand stores: useAuthStore · useCartStore · useAlertStore│
│  Axios interceptor: auto-refresh JWT on 401                 │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTP / REST
┌────────────────────────────▼────────────────────────────────┐
│                    Express API  (:5000)                      │
│  Middleware: JWT auth · admin guard · error handler          │
│  Controllers: auth · products · suppliers · purchase-orders  │
│               invoices · reports · settings · users          │
│  Services: fefoService · pdfService · numberingService       │
└────────────────────────────┬────────────────────────────────┘
                             │ Sequelize ORM
┌────────────────────────────▼────────────────────────────────┐
│                          MySQL                               │
│  13 models · 14 migrations · row-level locking (FOR UPDATE) │
└─────────────────────────────────────────────────────────────┘
```

**Key architectural choices:**

- **FEFO at application layer** with `SELECT ... FOR UPDATE` row-level locks prevents two concurrent sales from consuming the same batch.
- **JWT access token in memory** (never in localStorage) and **refresh token in httpOnly cookie** eliminates XSS token theft.
- **Sequelize transactions** wrap all multi-table writes (invoice creation, stock receipt, PO updates) for atomicity.
- **Multi-shop isolation** via `shop_id` foreign key — every query is scoped to the authenticated user's shop.

---

## Getting Started

### Prerequisites

- Node.js >= 18
- MySQL >= 8.0
- npm or yarn

### Backend Setup

```bash
cd backend
npm install

# Copy and fill in environment variables
cp .env.example .env

# Run database migrations
npx sequelize-cli db:migrate

# (Optional) Seed category data
npx sequelize-cli db:seed:all

# Start development server
npm run dev
```

The API server starts on `http://localhost:5000`.

### Frontend Setup

```bash
cd frontend
npm install

# Start development server
npm run dev
```

The React app starts on `http://localhost:5173`. The Vite dev server proxies `/api` requests to the backend automatically.

### First-Time Use

Open `http://localhost:5173/register` to create your shop and admin account. You will be redirected to the dashboard after registration.

---

## Environment Variables

Create `backend/.env` from `backend/.env.example`:

| Variable | Description | Example |
|---|---|---|
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Environment | `development` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | Database name | `medical_inventory` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | `your_password` |
| `JWT_ACCESS_SECRET` | Secret for access tokens | *(random string)* |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens | *(random string)* |
| `JWT_ACCESS_EXPIRES` | Access token lifetime | `15m` |
| `JWT_REFRESH_EXPIRES` | Refresh token lifetime | `7d` |
| `COOKIE_SECRET` | Cookie signing secret | *(random string)* |
| `FRONTEND_URL` | Allowed CORS origin | `http://localhost:5173` |
| `SMTP_HOST` | SMTP server hostname | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_SECURE` | Use TLS on connect (port 465) | `false` |
| `SMTP_USER` | SMTP login username | `your_email@gmail.com` |
| `SMTP_PASS` | SMTP password or app password | *(app password)* |
| `SMTP_FROM` | Sender display name + address | `MediStock <your_email@gmail.com>` |

---

## Database

### Models (13 total)

| Model | Key Fields |
|---|---|
| `Shop` | name, address, phone |
| `User` | name, email, role (admin/staff), **shop_id**, is_active |
| `Category` | name *(seeded, global — shared across all shops)* |
| `Supplier` | name, contact_person, phone, email, gstin, is_active, **shop_id** |
| `Product` | name, sku, category_id, supplier_id, sale_price, gst_percent, reorder_level, **shop_id** |
| `StockBatch` | product_id, batch_number, expiry_date, quantity_remaining, cost_price, **shop_id** |
| `PurchaseOrder` | supplier_id, order_number, status, order_date, **shop_id** |
| `PurchaseOrderItem` | purchase_order_id, product_id, quantity, unit_cost *(inherits shop via PO)* |
| `StockReceipt` | supplier_id, purchase_order_id, **shop_id** |
| `StockReceiptItem` | stock_receipt_id, product_id, stock_batch_id *(inherits shop via receipt)* |
| `Invoice` | invoice_number, grand_total, payment_method, is_cancelled, **shop_id** |
| `InvoiceItem` | invoice_id, product_id, stock_batch_id, quantity, unit_price *(inherits shop via invoice)* |
| `Setting` | key, value, **shop_id** *(composite unique on key + shop_id; seeded automatically on shop registration)* |

### Migrations

Migrations live in `backend/migrations/`. Run all pending migrations with:

```bash
npx sequelize-cli db:migrate
```

Undo the last migration:

```bash
npx sequelize-cli db:migrate:undo
```

---

## API Reference

All routes require `Authorization: Bearer <token>` except auth endpoints.

### Auth

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create shop + admin account |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout (clears refresh cookie) |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/me` | Current user profile |
| PUT | `/api/auth/me/password` | Change password |
| POST | `/api/auth/forgot-password` | Send password reset email |
| POST | `/api/auth/reset-password/:token` | Reset password using token from email |

### Products

| Method | Endpoint | Descriptions |
|---|---|---|
| GET | `/api/products` | List products (paginated, search, category filter) |
| POST | `/api/products` | Create product |
| GET | `/api/products/:id` | Product detail |
| PUT | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Soft-delete product |
| GET | `/api/products/low-stock` | Products below reorder level |
| GET | `/api/products/near-expiry` | Products expiring within threshold |
| GET | `/api/products/expired` | Products with expired batches |
| GET | `/api/products/:id/batches` | All stock batches for a product |

### Purchase Orders

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/purchase-orders` | List POs with status filter |
| POST | `/api/purchase-orders` | Create PO |
| GET | `/api/purchase-orders/:id` | PO detail |
| PUT | `/api/purchase-orders/:id` | Update PO |
| PUT | `/api/purchase-orders/:id/receive-stock` | Receive stock (creates batches) |

### Invoices

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/invoices` | Create invoice with FEFO allocation |
| GET | `/api/invoices` | List invoices (`?from=`, `?to=`, `?search=`, `?payment_method=`, `?payment_status=`, `?page=`, `?limit=`) |
| GET | `/api/invoices/:id` | Invoice detail with items |
| GET | `/api/invoices/:id/pdf` | Download invoice PDF (`?duplicate=true` adds watermark) |
| PUT | `/api/invoices/:id/cancel` | Cancel invoice (reverses stock) |
| GET | `/api/invoices/today` | Today's sales summary |

### Reports

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/reports` | Dashboard stats |
| GET | `/api/reports/sales` | Sales report by date range |
| GET | `/api/reports/expiry` | Expiry report |
| GET | `/api/reports/low-stock` | Low-stock report |
| GET | `/api/reports/stock-valuation` | Inventory valuation |
| GET | `/api/reports/export-csv` | Export report as CSV |

### Stock Batches

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/stock-batches/:id` | Get a single batch |
| PUT | `/api/stock-batches/:id` | Edit batch details (number, dates, cost, quantities) |

### Suppliers

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/suppliers` | List suppliers (`?active=true\|false\|all`, `?search=`) |
| POST | `/api/suppliers` | Create supplier |
| GET | `/api/suppliers/:id` | Supplier detail |
| PUT | `/api/suppliers/:id` | Update supplier |
| PUT | `/api/suppliers/:id/toggle` | Toggle active/inactive status |
| DELETE | `/api/suppliers/:id` | Deactivate supplier (soft-delete) |

### Categories, Users, Settings

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/categories` | List categories |
| GET/POST/PUT/DELETE | `/api/users` | Staff user CRUD (admin only) |
| GET/PUT | `/api/settings` | Read/write settings |

---

## Project Structure

```
medical-inventory/
├── backend/
│   ├── config/
│   │   └── database.js          # Sequelize connection pool config
│   ├── controllers/             # Request handlers (10 modules)
│   ├── routes/                  # Express router definitions (10 modules)
│   ├── models/                  # Sequelize model definitions (13 models)
│   ├── migrations/              # Sequelize CLI migrations (14 files)
│   ├── seeders/                 # Seed data (categories)
│   ├── services/
│   │   ├── fefoService.js       # FEFO batch allocation with row-level locks
│   │   ├── pdfService.js        # Invoice PDF generation
│   │   └── numberingService.js  # Auto-incrementing PO/invoice numbers
│   ├── middleware/
│   │   ├── auth.js              # JWT verification
│   │   ├── adminGuard.js        # Admin-only route guard
│   │   └── errorHandler.js      # Centralized error responses
│   ├── utils/                   # Shared helpers
│   ├── server.js                # Express app bootstrap
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── Auth/            # LoginPage, RegisterPage
│       │   ├── Dashboard/       # DashboardPage (stats + charts)
│       │   ├── Products/        # ProductsPage, ProductForm, ProductDetailPage
│       │   ├── Suppliers/       # SuppliersPage
│       │   ├── PurchaseOrders/  # PO list, create, detail
│       │   ├── Billing/         # POS interface (BillingPage)
│   ├── Invoices/        # InvoicesListPage, InvoiceDetailPage
│       │   ├── Reports/         # Multi-tab report views
│       │   ├── Settings/        # SettingsPage
│       │   ├── Users/           # UserManagementPage (admin)
│       │   ├── Layout/          # AppShell, Sidebar
│       │   └── common/          # Badge, Modal, Pagination, ConfirmDialog
│       ├── store/
│       │   ├── useAuthStore.js  # Access token + user
│       │   ├── useCartStore.js  # POS cart state
│       │   └── useAlertStore.js # Low-stock / near-expiry badge counts
│       ├── services/
│       │   └── api.js           # Axios instance with JWT interceptor
│       ├── utils/
│       │   └── formatters.js    # Date, currency, number formatters
│       ├── App.jsx              # Routes + auth initialization
│       └── main.jsx             # React entry point
│
├── decisions/                   # Architecture Decision Records (ADR-001 to ADR-009)
├── task.md                      # Phase-based task tracker
└── .gitignore
```

---

## Key Design Decisions

Full rationale is documented in the `decisions/` folder. Summary:

| Decision | Choice | Reason |
|---|---|---|
| ORM | Sequelize | Complex FK relationships, transactions, row-level locking (`FOR UPDATE`) — ADR-001 |
| State management | Zustand | Minimal boilerplate; selector-based subscriptions avoid unnecessary re-renders — ADR-002 |
| JWT strategy | Access token in memory + refresh in httpOnly cookie | Prevents XSS token theft; auto-refresh is transparent to the user — ADR-003 |
| Forgot password | Crypto random token (SHA-256 hashed in DB), sent via email, 1-hour expiry | Token never stored plain; resetting invalidates all active sessions |
| FEFO implementation | Application-layer with `SELECT ... FOR UPDATE` | Prevents double-allocation during concurrent sales without a separate queue — ADR-004 |
| Categories | Static seed, not user-editable | Prevents fragmentation of the product catalog — ADR-005 |
| Multi-shop isolation | shop_id on every business table | Every query is scoped to `req.user.shop_id` — ADR-006 |
| Per-item GST & discount | GST snapshotted from product at sale time; applied after item discount; bill-level discount reduces pre-GST subtotal | Supports mixed GST rates per item; historical accuracy if rates change — ADR-007 |
| Supplier status toggle | Dedicated `PUT /toggle` endpoint; soft-deactivate only (no hard delete) | Preserves PO and product history; allows reactivation — ADR-008 |
| Invoice management & duplicate PDF | Separate `/invoices` route from POS; duplicate reprint adds diagonal watermark | Keeps POS UI uncluttered; watermark prevents duplicate from being mistaken for original — ADR-009 |

---

## Roles

| Role | Capabilities |
|---|---|
| **Admin** | Full access: products, suppliers, POs, billing, invoices, reports, settings, user management |
| **Staff** | Products (read), suppliers (read), create POs, billing, invoices, reports |

---

## License

This project is for educational and internal use. No license is currently specified.
