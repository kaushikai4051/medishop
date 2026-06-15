# Medical Shop Inventory — Task Tracker

## Phase 0: Scaffold
- [x] Create project directory structure
- [x] Create task.md
- [x] Create decisions/ folder with ADR files
- [ ] Initialize git repository

## Phase 1: Foundation
### Backend
- [ ] Initialize Node/Express project, install all dependencies
- [ ] config/database.js — Sequelize pool config
- [ ] Migration 001: users table
- [ ] Migration 002: categories table
- [ ] Seeder 001: seed 9 categories
- [ ] User model
- [ ] Auth controller (login / logout / refresh with httpOnly cookie)
- [ ] authenticate middleware (JWT access token verification)
- [ ] Category controller (GET /api/categories)
- [ ] server.js wired with CORS, cookie-parser, error handler

### Frontend
- [ ] Initialize Vite + React + Tailwind project
- [ ] Install all frontend dependencies
- [ ] src/services/api.js — Axios instance with refresh interceptor
- [ ] src/store/authStore.js — Zustand (access token in memory)
- [ ] LoginPage.jsx
- [ ] AppShell.jsx + Sidebar.jsx (nav stubbed)
- [ ] PrivateRoute + React Router setup

## Phase 2: Product Catalog
### Backend
- [ ] Migration 003: suppliers table
- [ ] Migration 004: products table
- [ ] Migration 005: stock_batches table
- [ ] Supplier model + Product model + StockBatch model
- [ ] models/index.js — all associations
- [ ] Product controller: list (paginate/search/category), CRUD, soft-delete, batch list
- [ ] Supplier controller: full CRUD
- [ ] Routes: /api/products, /api/suppliers

### Frontend
- [ ] ProductsPage.jsx with CategoryTabBar (fetches /api/categories)
- [ ] ProductTable.jsx + SearchBar
- [ ] ProductForm.jsx (add/edit modal)
- [ ] ProductDetailPage.jsx (with batch list)
- [ ] SuppliersPage.jsx with CRUD modals

## Phase 3: Purchase Orders & Stock Receipt
### Backend
- [ ] Migration 006: purchase_orders table
- [ ] Migration 007: purchase_order_items table
- [ ] Migration 008: stock_receipts table
- [ ] Migration 009: stock_receipt_items table
- [ ] PurchaseOrder + PurchaseOrderItem + StockReceipt + StockReceiptItem models
- [ ] services/poNumberService.js
- [ ] PO controller: create (with items), update status, receive stock (atomic)
- [ ] StockReceipt controller
- [ ] Routes: /api/purchase-orders, /api/stock-receipts

### Frontend
- [ ] PurchaseOrdersPage.jsx (status filter tabs)
- [ ] CreatePOPage.jsx (supplier selector + product line-item builder)
- [ ] PODetailPage.jsx
- [ ] ReceiveStockPage.jsx (per-item: batch#, expiry, qty, cost)

## Phase 4: Billing / POS
### Backend
- [ ] Migration 010: invoices table
- [ ] Migration 011: invoice_items table
- [ ] Invoice + InvoiceItem models
- [ ] services/fefoService.js — FEFO allocation with FOR UPDATE lock
- [ ] services/invoiceNumberService.js
- [ ] services/pdfService.js — PDFKit invoice PDF
- [ ] Invoice controller: createInvoice (atomic FEFO + deduct), getInvoice, getPDF, cancelInvoice
- [ ] Routes: /api/invoices

### Frontend
- [ ] src/store/cartStore.js — Zustand cart (addItem, updateQty, removeItem, setDiscount, clearCart)
- [ ] BillingPage.jsx — split-panel POS
- [ ] InvoiceSuccessModal with Print/PDF button
- [ ] InvoiceDetailPage.jsx

## Phase 5: Reports & Alerts
### Backend
- [ ] Migration 012: settings table (key/value) + seed near_expiry_days=90
- [ ] Report controller: getDashboard, getSalesReport, getExpiryReport, getLowStockReport, getStockValuationReport
- [ ] CSV export for sales + valuation
- [ ] Routes: /api/reports

### Frontend
- [ ] src/store/alertStore.js — Zustand alert counts
- [ ] DashboardPage.jsx (stat cards + sales bar chart + recent invoices + near-expiry items)
- [ ] ReportsPage.jsx with 4 tabs
- [ ] SalesReport.jsx (date range, bar chart, export)
- [ ] ExpiryReport.jsx (urgency color badges)
- [ ] LowStockReport.jsx
- [ ] ValuationReport.jsx
- [ ] Sidebar alert badge counts wired to alertStore

## Phase 5.5: Multi-Shop User Registration
### Backend
- [ ] Migration 013: shops table (name, address, phone, is_active)
- [ ] Migration 014: add shop_id to users (FK → shops, nullable)
- [ ] Shop model
- [ ] requireAdmin middleware (role guard)
- [ ] Update User model — add shop_id field
- [ ] Update models/index.js — Shop ↔ User associations
- [ ] authController — add register endpoint (atomic shop + admin creation)
- [ ] userController — admin CRUD for users within own shop
- [ ] routes/users.js — GET/POST /api/users, PUT/DELETE /api/users/:id
- [ ] Update routes/auth.js — add POST /auth/register

### Frontend
- [ ] RegisterPage.jsx — shop + admin account creation form
- [ ] UserManagementPage.jsx — admin panel to list/create/edit/deactivate shop users
- [ ] Update LoginPage.jsx — "Register new shop" link
- [ ] Update App.jsx — add /register and /users routes
- [ ] Update Sidebar.jsx — "Users" nav item visible to admins only

## Phase 5.8: Shop Isolation (Data Scoping)
### Database
- [x] Migration 016: add shop_id (FK → shops) to suppliers, products, stock_batches, purchase_orders, stock_receipts, invoices
- [x] Migration 016: add shop_id to settings + change unique constraint from (key) to (key, shop_id)
- [x] Migration 016b: fix settings composite unique index

### Models
- [x] Supplier, Product, StockBatch, PurchaseOrder, StockReceipt, Invoice — add shop_id field
- [x] Setting — add shop_id field, remove unique from key field (DB composite index handles uniqueness)
- [x] models/index.js — Shop.hasMany / belongsTo associations for all 7 tables

### Controllers (every query scoped to req.user.shop_id)
- [x] supplierController — findAll/findOne/create/update/remove all scoped to shop_id
- [x] productController — list, get, create, update, remove, getBatches, lowStock, nearExpiry, expired
- [x] stockBatchController — get, update scoped via shop_id on stock_batches
- [x] purchaseOrderController — list, get, create, update, receiveStock, cancel; StockBatch/StockReceipt.create carry shop_id
- [x] stockReceiptController — list, get, create; Supplier fallback scoped to shop; StockBatch.create carries shop_id
- [x] invoiceController — list, todaySummary, get, create (+ product ownership validation), getPDF, cancel
- [x] settingsController — getAll, update use findOne+create instead of upsert, scoped to shop_id
- [x] reportController — all ORM queries and raw SQL carry shop_id filter

### Auth
- [x] authController.register — bulk-creates 4 default settings (near_expiry_days, shop_name, shop_address, shop_phone) for the new shop inside the registration transaction

### Docs
- [x] README.md — database model table updated, architecture and design decisions updated

## Phase 5.7: Edit Stock Batch
### Backend
- [x] controllers/stockBatchController.js — get (GET /api/stock-batches/:id) and update (PUT /api/stock-batches/:id)
- [x] routes/stockBatches.js — GET /:id, PUT /:id
- [x] server.js — register /api/stock-batches route (authenticated)
- [x] Validation: quantity_remaining cannot exceed quantity_received or be negative

### Frontend
- [x] ProductDetailPage.jsx — EditBatchForm component (batch_number, expiry_date, manufacture_date, cost_price, quantity_received, quantity_remaining)
- [x] Edit icon button on each batch row opens EditBatchForm in a modal
- [x] Client-side validation mirrors backend rules; shows dispensed quantity hint
- [x] On save, batch list reloads automatically

### Docs
- [x] README.md — Stock Batches API section added, Batch Tracking feature updated

## Phase 5.6: Forgot Password
### Backend
- [x] Migration 015: add reset_password_token + reset_password_expires to users table
- [x] Update User model with reset_password_token and reset_password_expires fields
- [x] Install nodemailer
- [x] services/emailService.js — HTML reset email via SMTP
- [x] authController — forgotPassword (generates SHA-256 hashed token, sends email)
- [x] authController — resetPassword (validates token, sets new password, invalidates sessions)
- [x] routes/auth.js — POST /auth/forgot-password, POST /auth/reset-password/:token
- [x] Update .env.example with SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM

### Frontend
- [x] ForgotPasswordPage.jsx — email form, success confirmation state
- [x] ResetPasswordPage.jsx — new password + confirm form, client-side validation
- [x] LoginPage.jsx — "Forgot password?" link below password field
- [x] App.jsx — /forgot-password and /reset-password/:token routes

### Docs
- [x] README.md — new API endpoints, SMTP env vars, design decisions table

## Phase 5.11: Invoice Management Page
### Backend
- [x] invoiceController.list — add `search` (invoice_number LIKE), `payment_method`, `payment_status` query filters
- [x] invoiceController.getPDF — accept `?duplicate=true`; pass flag to pdfService
- [x] pdfService — diagonal "DUPLICATE COPY" watermark + "DUPLICATE COPY" label in header when flag is set

### Frontend
- [x] components/Invoices/InvoicesListPage.jsx — search bar (invoice #), date range pickers (From / To), payment method dropdown, status dropdown, paginated table (Invoice #, Date, Customer, Payment, GST, Grand Total, Status), View + Reprint actions
- [x] components/Invoices/InvoiceDetailPage.jsx — moved from Billing/; same component, new canonical path
- [x] App.jsx — `/invoices` → InvoicesListPage; `/invoices/:id` → InvoiceDetailPage; legacy `/billing/:id` kept pointing to InvoiceDetailPage
- [x] Sidebar.jsx — "Invoices" nav item (FiList icon) added after Billing

### Docs
- [x] README.md — Invoice Management feature description updated; Invoices API table expanded; Project Structure updated
- [x] task.md — this phase entry

## Phase 5.9: Supplier Activate / Deactivate
### Backend
- [x] supplierController — `toggle` handler flips `is_active` and returns updated supplier
- [x] routes/suppliers.js — `PUT /:id/toggle` registered before `PUT /:id` to avoid param shadowing

### Frontend
- [x] SuppliersPage.jsx — Active / Inactive / All filter tab group wired to `?active=` query param
- [x] Replace trash icon with `FiPower` toggle button; color: red-hover for active, green-hover for inactive
- [x] Inactive supplier rows rendered at 60 % opacity for visual distinction
- [x] ConfirmDialog message and label are context-aware ("Activate" vs "Deactivate")

### Docs
- [x] README.md — Features table updated; Suppliers API section expanded with toggle endpoint; Model table updated with `is_active`
- [x] task.md — this phase entry

## Phase 5.10: Per-Item Discount & GST on Invoices
### Backend
- [x] Migration 017 — add `gst_percent` + `gst_amount` columns to `invoice_items`
- [x] InvoiceItem model — add `gst_percent`, `gst_amount` fields
- [x] invoiceController — fetch product GST rate; compute per-item GST (on after-discount amount); store `gst_amount` per line; `tax_amount` = sum of item GST; `grand_total` = subtotal − bill-discount + GST
- [x] pdfService — redesigned table: `#`, `Product`, `Qty`, `Rate`, `Disc%`, `GST%`, `GST Amt`, `Total`; batch/expiry on compact sub-row; totals show Subtotal / Bill Discount / GST / Grand Total separately

### Frontend
- [x] cartStore.js — `gst_percent` stored per cart item; `gstTotal` and `grandTotal` getters updated
- [x] BillingPage.jsx — per-item `Disc %` input inline in cart; GST badge on product cards; GST line in totals panel; "Bill Disc %" label disambiguates from item discount
- [x] InvoiceDetailPage.jsx — `Disc%`, `GST%`, `GST Amt` columns shown conditionally when data exists; GST line in totals footer

### Docs
- [x] README.md — Point of Sale feature updated; Invoice API section updated with GST description

## Phase 6: Polish
- [ ] SettingsPage.jsx (change password, near-expiry threshold)
- [ ] Mobile-responsive sidebar (hamburger)
- [ ] Loading skeletons on all table pages
- [ ] Empty states for all tables
- [ ] Confirmation dialogs for destructive actions
- [ ] Expiry/low-stock status badges on rows
- [ ] Error boundary
- [ ] .env.example files
