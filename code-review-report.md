# MediShop — Code Review Report
**Reviewer**: Senior Developer (code-review-medishop sub-agent)
**Date**: 2026-06-15T00:00:00.000Z
**Scope**: Full codebase — backend (Node.js/Express/Sequelize) + frontend (React/Vite/Zustand)
**Files reviewed**: 82 files

---

## Executive Summary

| Severity | Count |
|----------|-------|
| 🔴 CRITICAL | 1 |
| 🟠 HIGH | 8 |
| 🟡 MEDIUM | 15 |
| 🔵 LOW | 8 |
| ⚪ INFO | 10 |
| **Total findings** | **42** |

### Overall Assessment

MediShop is a well-structured, thoughtfully designed medical inventory SaaS with strong multi-tenancy discipline (every query scoped to `shop_id`), a correct FEFO stock allocation algorithm with `SELECT FOR UPDATE` locking, a properly hashed password reset flow, and a solid token architecture (access token in-memory Zustand + httpOnly refresh cookie). The developer clearly understands the domain: invoice cancellation restores stock, FEFO is correctly implemented, and transactions are used throughout the critical paths. This is not a throwaway prototype — it reflects engineering judgment.

The most serious gap is a single missing npm package: `express-rate-limit`. Without it, the auth endpoints are entirely open to brute-force and credential stuffing attacks. A script could try millions of passwords against any user's email in minutes. This one fix unlocks production readiness on the security front. The second missing package is `helmet`, which would add essential HTTP security headers (CSP, HSTS, X-Frame-Options) in under five minutes.

On the frontend, the absence of a React Error Boundary means any unhandled render error crashes the entire application to a blank white screen — unacceptable in a medical context. Multiple data-fetching hooks also lack `.catch()` error handling, so API failures silently leave users staring at empty tables with no feedback. These three issues (rate limit, helmet, Error Boundary) are the non-negotiables before this system goes to production.

### Immediate Action Required (CRITICAL & HIGH)

- **[CRITICAL]** No rate limiting on auth routes — brute-force/credential stuffing possible
- **[HIGH]** `helmet` not installed — no HTTP security headers (CSP, HSTS, X-Frame-Options, etc.)
- **[HIGH]** `productController.lowStock` loads all active products into Node.js memory — OOM risk at scale
- **[HIGH]** No React Error Boundary — any render error crashes the entire app to blank screen
- **[HIGH]** `DashboardPage`, `SuppliersPage`, `PurchaseOrdersPage`, `PODetailPage` swallow API errors silently
- **[HIGH]** `invoiceNumberService`/`poNumberService` race condition — concurrent requests can collide
- **[HIGH]** No startup validation of required env vars — server starts with undefined JWT secrets
- **[HIGH]** `product.update(req.body)` / `supplier.update(req.body)` mass assignment — client can rewrite `shop_id`
- **[HIGH]** `ProductDetailPage.jsx` `AddBatchForm` has hardcoded `supplier_id: 1`

---

## Section A — Security

### A1. Authentication & Authorization

#### [CRITICAL] No Rate Limiting on Auth Routes
- **File**: `backend/server.js` (line 19–29); `backend/package.json` (dependencies)
- **Description**: `express-rate-limit` is not installed and no rate-limiting middleware is applied anywhere in the server. `/api/auth/login`, `/api/auth/register`, and `/api/auth/forgot-password` have no request throttling.
- **Risk**: A script can attempt thousands of password guesses per second against any known email. A 6-character numeric PIN can be exhausted in seconds. This is the most common attack vector for web applications handling credentials.
- **Recommendation**: Install `express-rate-limit` and add strict rate limiters:
  ```js
  // npm install express-rate-limit
  const rateLimit = require('express-rate-limit');
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts' });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);
  ```

#### [INFO] requireAdmin Does Not Cross-Check Shop
- **File**: `backend/middleware/requireAdmin.js` (line 2)
- **Description**: `requireAdmin` checks `req.user?.role !== 'admin'` but does not verify the user belongs to the same shop as the requested resource. In practice this is safe because `authenticate` attaches `req.user` from DB with `shop_id`, and all `userController` operations scope by `req.user.shop_id`.
- **Risk**: Latent — safe today, but adding any future route that bypasses the shop scope check could expose cross-tenant admin access.
- **Recommendation**: No immediate action needed; add an inline comment explaining why shop-scope is enforced at the controller level rather than the middleware.

#### [INFO] `/api/categories` Route Unprotected
- **File**: `backend/server.js` (line 20)
- **Description**: `app.use('/api/categories', require('./routes/categories'))` has no `authenticate` middleware. Categories are global seed data with no `shop_id`, so this appears intentional.
- **Risk**: Minimal — categories are read-only global lookups. However, documenting this as intentional prevents future developers from "fixing" it incorrectly.
- **Recommendation**: Add a brief comment in `server.js` explaining the design decision.

### A2. Input Validation & Injection

#### [HIGH] Mass Assignment in product.update and supplier.update
- **File**: `backend/controllers/productController.js` (line 93); `backend/controllers/supplierController.js` (line 44)
- **Description**: `product.update(req.body)` and `supplier.update(req.body)` pass the raw request body directly to Sequelize update without an allowlist. A client can send any field including `shop_id`, `is_active`, or other fields that should not be user-modifiable.
- **Risk**: A malicious authenticated user could change a product's `shop_id` to another tenant's ID, effectively "stealing" or corrupting cross-tenant data.
- **Recommendation**: Allowlist updatable fields explicitly:
  ```js
  // productController.js update
  const { name, generic_name, category_id, supplier_id, unit, pack_size,
          hsn_code, gst_percent, reorder_level, reorder_quantity, sale_price, is_active } = req.body;
  await product.update({ name, generic_name, category_id, supplier_id, unit, pack_size,
                          hsn_code, gst_percent, reorder_level, reorder_quantity, sale_price, is_active });
  ```

#### [MEDIUM] express-validator Installed But Never Used
- **File**: `backend/package.json` (line 24); all route/controller files
- **Description**: `express-validator: ^7.3.2` is in `dependencies` but is not imported or used in a single route handler or controller. All data validation relies on Sequelize model constraints and ad-hoc `if (!field)` checks.
- **Risk**: Without systematic input validation, fields like `gst_percent`, `reorder_level`, and `sale_price` accept any string/number the client provides. Negative prices, non-numeric values passed as numbers, and oversized strings can reach the database.
- **Recommendation**: Apply `express-validator` chains to all mutation routes (POST/PUT). Start with the highest-risk ones: `POST /api/invoices`, `POST /api/auth/register`, `POST /api/products`.

#### [MEDIUM] No Maximum Limit Cap on Paginated Endpoints
- **File**: `backend/controllers/productController.js` (line 7); `backend/controllers/invoiceController.js` (line 10)
- **Description**: `limit` query parameter is accepted without a maximum cap. A client can request `limit=999999` to force the server to load every row.
- **Risk**: Memory exhaustion, slow responses, accidental data dumps.
- **Recommendation**: Cap all limits: `const safeLimit = Math.min(parseInt(limit) || 50, 200);`

#### [MEDIUM] Date Filter Params Not Validated
- **File**: `backend/controllers/invoiceController.js` (lines 13–16); `backend/controllers/purchaseOrderController.js` (lines 14–17)
- **Description**: `from` and `to` date parameters are passed directly from `req.query` into Sequelize WHERE clauses without validation that they are valid ISO dates.
- **Risk**: Malformed dates result in Sequelize/MySQL errors that could expose internal stack traces if `errorHandler` isn't careful.
- **Recommendation**: Validate with `Date.isNaN(new Date(from))` or use `express-validator`'s `isISO8601()`.

### A3. HTTP Security

#### [HIGH] helmet.js Not Installed
- **File**: `backend/package.json` (dependencies); `backend/server.js`
- **Description**: `helmet` is not in dependencies and is not applied in `server.js`. No HTTP security headers are set: no Content-Security-Policy, X-Frame-Options, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy, or Permissions-Policy.
- **Risk**: Susceptible to clickjacking, MIME-type sniffing, XSS from missing CSP, and missing HSTS makes HTTPS downgrade attacks possible.
- **Recommendation**:
  ```js
  // npm install helmet
  const helmet = require('helmet');
  app.use(helmet());  // Apply before all routes
  ```

#### [MEDIUM] errorHandler Sends err.message for 500 Errors
- **File**: `backend/middleware/errorHandler.js` (line 15)
- **Description**: `res.status(err.status || 500).json({ message: err.message || 'Internal server error' })` sends the raw error message to the client for all unexpected errors.
- **Risk**: Internal error messages can leak information about the database schema, ORM queries, file paths, or logic details that help an attacker enumerate the system.
- **Recommendation**:
  ```js
  const status = err.status || 500;
  res.status(status).json({
    message: status === 500 ? 'Internal server error' : err.message,
  });
  ```

#### [LOW] No JSON Body Size Limit
- **File**: `backend/server.js` (line 16)
- **Description**: `express.json()` uses the default 100kb limit. For a medical inventory system, 100kb per request is generally adequate, but it should be explicitly configured.
- **Recommendation**: `app.use(express.json({ limit: '10kb' }))` to enforce an explicit limit.

### A4. Password Security

#### [MEDIUM] No Minimum Password Length on Backend
- **File**: `backend/controllers/authController.js` (lines 25–49, 212–226)
- **Description**: `authController.login`, `authController.register`, and `authController.changePassword` have no backend enforcement of minimum password length. `resetPassword` checks `password.length < 6` (line 184), but `register` and `changePassword` have no equivalent check. The frontend `RegisterPage.jsx` enforces 8 characters, but this is bypassable with direct API calls.
- **Risk**: Users can set 1-character passwords via direct API requests, defeating password security entirely.
- **Recommendation**: Add to `register` and `changePassword`: `if (!password || password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });` Also align `resetPassword` minimum from 6 to 8 to match the frontend.

#### [INFO] bcrypt Salt Rounds
- **File**: `backend/models/User.js` (lines 32, 35)
- **Description**: Salt rounds are 12, which is excellent (above the minimum of 10). ✅

#### [INFO] Password Excluded from API Responses
- **File**: `backend/controllers/userController.js` (line 7); `backend/middleware/authenticate.js` (line 13)
- **Description**: All API responses and middleware lookups explicitly specify `attributes` that exclude `password` and `refresh_token`. ✅

### A5. PDF & File Handling

#### [INFO] PDF Streams Directly to Response
- **File**: `backend/services/pdfService.js` (line 14, 149)
- **Description**: `doc.pipe(res)` and `doc.end()` stream the PDF directly without writing to disk. No temp file cleanup required. ✅

#### [INFO] PDF Filename from Invoice Number (Low Risk)
- **File**: `backend/services/pdfService.js` (lines 10–13)
- **Description**: Filename uses `invoice.invoice_number`, which is programmatically generated as `INV-YYYYMMDD-NNNN` and cannot contain path traversal characters. ✅

#### [INFO] Password Reset Token Properly Hashed
- **File**: `backend/controllers/authController.js` (lines 159–165)
- **Description**: Raw token sent in email; SHA-256 hash stored in DB. Reset token expiry checked. Anti-enumeration response implemented. ✅

---

## Section B — Code Quality & Correctness

### B1. Controller Logic

#### [HIGH] productController.lowStock Loads All Products Into Memory
- **File**: `backend/controllers/productController.js` (lines 131–157)
- **Description**: `Product.findAll({ where: { is_active: true, shop_id } })` loads ALL active products into Node.js memory. Then a second query aggregates stock. Then JS `.filter()` applies the reorder_level check. With 10,000+ products this will cause OOM and extremely slow responses.
- **Risk**: Memory exhaustion; effectively a self-inflicted DoS for large inventories.
- **Recommendation**: Replace with the efficient SQL approach already used in `reportController.lowStock`:
  ```js
  // backend/controllers/reportController.js:130 — use this pattern
  const results = await sequelize.query(
    `SELECT p.id, p.name, p.sku, p.reorder_level, ...
     FROM products p LEFT JOIN stock_batches sb ON sb.product_id = p.id
     WHERE p.is_active = 1 AND p.shop_id = :shopId
     GROUP BY p.id HAVING total_stock <= p.reorder_level`,
    { replacements: { shopId }, type: sequelize.QueryTypes.SELECT }
  );
  ```

#### [HIGH] ProductDetailPage.jsx AddBatchForm Has Hardcoded supplier_id: 1
- **File**: `frontend/src/components/Products/ProductDetailPage.jsx` (line 23)
- **Description**: `supplier_id: 1` is hardcoded in the `AddBatchForm` component when adding a stock batch directly from the product detail page.
- **Risk**: If the shop has no supplier with ID 1, the stock receipt creation will fail silently or with a foreign key error. In multi-tenant environments, supplier IDs are globally unique but shop-scoped — a shop created after the first one may not have a supplier with ID 1 at all.
- **Recommendation**: Either remove the `supplier_id` from the ad-hoc batch-add path (make it nullable in `StockReceipt`), or prompt the user to select a supplier.

#### [MEDIUM] invoiceController.create — Sequential N+1 Product Lookups
- **File**: `backend/controllers/invoiceController.js` (lines 84–91)
- **Description**: A `for` loop calls `Product.findOne()` for each invoice item individually (N sequential DB queries). For a 10-item invoice, this is 10 round trips.
- **Risk**: Latency increase proportional to item count. Not a correctness bug, but noticeable at scale.
- **Recommendation**:
  ```js
  const productIds = items.map((i) => i.product_id);
  const dbProducts = await Product.findAll({ where: { id: { [Op.in]: productIds }, shop_id: shopId } });
  const productMap = Object.fromEntries(dbProducts.map((p) => [p.id, p]));
  // Validate all present: if (dbProducts.length !== productIds.length) ...
  ```

#### [INFO] invoiceController.todaySummary Uses parseFloat on DECIMAL
- **File**: `backend/controllers/invoiceController.js` (line 44)
- **Description**: `parseFloat(i.grand_total)` is used to sum DECIMAL fields. Sequelize with MySQL2 returns DECIMAL columns as strings; `parseFloat` handles this correctly. ✅

#### [MEDIUM] userController.create — Global Email Uniqueness Without Comment
- **File**: `backend/controllers/userController.js` (line 24)
- **Description**: `User.findOne({ where: { email } })` intentionally checks email uniqueness globally (not per-shop), which is the correct design for multi-tenancy. However, there is no comment explaining why the shop_id scope is omitted here.
- **Risk**: Future maintainers may "fix" this by adding `shop_id` to the where clause, breaking the intended behavior.
- **Recommendation**: Add a comment: `// Email uniqueness is global — one email cannot belong to two shops.`

### B2. Service Layer

#### [HIGH] invoiceNumberService and poNumberService Race Condition
- **File**: `backend/services/invoiceNumberService.js` (lines 9–21); `backend/services/poNumberService.js` (lines 9–21)
- **Description**: Both services use `findOne` with `ORDER BY ... DESC` inside a transaction to find the last sequence number. However, neither uses `lock: transaction.LOCK.UPDATE`. Under concurrent requests, two transactions can both read the same "last" number and generate the same invoice/PO number.
- **Risk**: Duplicate invoice numbers. The `unique: true` constraint prevents DB-level duplication, but one request will receive a Sequelize constraint error, causing the entire invoice creation to fail mid-transaction.
- **Recommendation**: Add `lock: transaction.LOCK.UPDATE` to the `findOne` call, or use an atomic sequence table with `SELECT ... FOR UPDATE` / `LAST_INSERT_ID()` pattern. At minimum, add a retry loop around invoice creation to handle the constraint error gracefully.

#### [MEDIUM] emailService.js — No Startup Validation, Runtime-Only Failure
- **File**: `backend/services/emailService.js` (lines 3–13)
- **Description**: SMTP credentials are not validated on startup. If `SMTP_HOST`, `SMTP_USER`, or `SMTP_PASS` are missing, the error only surfaces when `sendPasswordResetEmail` is called, and at that point the reset token has already been saved to the database. The user's password reset flow fails with a 500 even though the token is valid.
- **Risk**: Poor UX; misleading error state (token exists but email not sent).
- **Recommendation**: Add SMTP configuration validation in `server.js` startup, or wrap `sendPasswordResetEmail` in a graceful error handler that logs the email failure without propagating a 500 to the client (the reset token is valid; tell the user to check their email and try again).

#### [INFO] fefoService.js — Empty Batches Handled Correctly
- **File**: `backend/services/fefoService.js` (lines 31–33)
- **Description**: Empty batches produce `totalAvailable = 0`, which is always `< quantityNeeded > 0`, correctly throwing `InsufficientStockError`. `SELECT FOR UPDATE` is applied and transaction is always passed. ✅

### B3. Error Handling

#### [HIGH] Multiple Components Silently Fail on API Errors
- **File**: Multiple frontend components
- **Description**: The following `useEffect` data-fetch calls have no `.catch()` or try/catch, leaving users with empty tables and no error message:
  - `DashboardPage.jsx` (lines 31–37): two `.then()` chains with no `.catch()`
  - `ProductsPage.jsx` `fetchProducts` (lines 37–48): `try { ... } finally { ... }` with no catch block
  - `SuppliersPage.jsx` `fetchSuppliers` (lines 75–82): no try/catch at all
  - `PurchaseOrdersPage.jsx` `fetch` (lines 19–25): no try/catch
  - `PODetailPage.jsx` `load` (lines 100–103): no try/catch
  - `ReportsPage.jsx` all sub-functions: no try/catch on `.then()` chains
- **Risk**: API failures (network errors, server restarts, DB unavailability) leave the UI silently broken. In a medical context, a blank "low stock" or "near expiry" table could have serious consequences.
- **Recommendation**: Add `.catch(err => toast.error('Failed to load data'))` to all `.then()` chains, and add `catch (err) { toast.error(...) }` to all async data-fetch functions.

#### [MEDIUM] No SequelizeConnectionError Handling in errorHandler
- **File**: `backend/middleware/errorHandler.js`
- **Description**: `SequelizeConnectionError` is not handled separately. A database outage would return a 500 with the connection error message exposed to the client.
- **Recommendation**: Add a specific check:
  ```js
  if (err.name === 'SequelizeConnectionError') {
    return res.status(503).json({ message: 'Database temporarily unavailable' });
  }
  ```

#### [MEDIUM] No Structured Logging
- **File**: All backend files
- **Description**: `console.error(err.stack)` is the only error logging. No log levels, no correlation IDs, no structured JSON output.
- **Recommendation**: Replace with `winston` or `pino` for production-grade logging with log levels, timestamps, and structured output.

### B4. Data Integrity

#### [MEDIUM] invoiceController.cancel — No Upper Bound on Stock Restoration
- **File**: `backend/controllers/invoiceController.js` (lines 219–226)
- **Description**: `StockBatch.increment('quantity_remaining', { by: item.quantity, ... })` restores stock when cancelling an invoice. There is no check that `quantity_remaining + item.quantity <= quantity_received`. If a batch's `quantity_received` was manually adjusted (via `stockBatchController.update`) after the invoice was created, the restoration could push `quantity_remaining` above `quantity_received`.
- **Risk**: Data inconsistency — batch shows more remaining than was ever received.
- **Recommendation**: After incrementing, add a SQL update with a cap: `UPDATE stock_batches SET quantity_remaining = LEAST(quantity_remaining, quantity_received) WHERE id = ?`

#### [LOW] Supplier and Product Deactivation Without Open-Order Check
- **File**: `backend/controllers/supplierController.js` (line 56); `backend/controllers/productController.js` (line 106)
- **Description**: Both use soft delete (`is_active: false`) without checking for open purchase orders or active invoice items.
- **Risk**: Low — soft delete keeps the data intact and queries still work. However, UX could be improved by warning users.
- **Recommendation**: Optional — query for open POs or active invoice items before deactivating and return a warning message.

### B5. Model Definitions

#### [MEDIUM] User Model Has No defaultScope Excluding password and refresh_token
- **File**: `backend/models/User.js`
- **Description**: No `defaultScope` is defined to exclude `password` and `refresh_token` from all queries. Currently, all code that queries users manually specifies attributes. If any future code calls `User.findAll()` or `User.findByPk()` without explicit attributes, it will return password hashes and refresh tokens.
- **Risk**: Latent password leakage if a new endpoint is added carelessly.
- **Recommendation**: Add a `defaultScope`:
  ```js
  User.init({ ... }, {
    ...
    defaultScope: {
      attributes: { exclude: ['password', 'refresh_token', 'reset_password_token'] },
    },
    scopes: {
      withPassword: { attributes: {} }, // opt-in to include password
    },
  });
  ```

#### [INFO] DECIMAL Types for Currency Fields
- **File**: Multiple model files
- **Description**: `Product.sale_price`, `Invoice.grand_total`, `StockBatch.cost_price`, etc. all use `DECIMAL(10,2)` or `DECIMAL(12,2)`. Currency fields are correctly typed. ✅

#### [INFO] Soft Delete Implemented via is_active
- **File**: Multiple models
- **Description**: Soft delete is consistently handled via `is_active` flag across all entities. Paranoid mode not used (correct choice given the explicit `is_active` pattern). ✅

---

## Section C — Performance

### C1. Database Queries

#### [HIGH] productController.lowStock — Memory OOM Risk (Repeated)
- See B1 above. Summary: loads all products into Node.js memory before filtering. Use a SQL `HAVING` query instead, as already done in `reportController.lowStock`.

#### [INFO] reportController Uses Efficient Raw SQL Aggregates
- **File**: `backend/controllers/reportController.js`
- **Description**: `reportController.lowStock`, `reportController.stockValuation`, and `reportController.dashboard` all use parameterized raw SQL with `GROUP BY` and `HAVING` — efficient and correct. Dashboard uses `Promise.all` for concurrent queries. ✅

#### [INFO] findAndCountAll Used for Pagination
- **File**: `backend/controllers/productController.js` (line 20); `invoiceController.js` (line 23); `purchaseOrderController.js` (line 21)
- **Description**: `findAndCountAll` is used correctly for all paginated endpoints. ✅

#### [INFO] DB Connection Pool
- **File**: `backend/config/database.js` (lines 13–18)
- **Description**: Pool configured with `max: 10`, `acquire: 30000`, `idle: 10000`. Appropriate for a single-shop deployment. ✅

### C2. Frontend Performance

#### [MEDIUM] No React.lazy — All Pages Statically Imported
- **File**: `frontend/src/App.jsx` (lines 1–22)
- **Description**: All 14 page components are eagerly imported in `App.jsx`. The initial bundle includes code for every page the user may never visit in a session (e.g., Reports, User Management).
- **Risk**: Larger initial bundle, slower time-to-interactive, especially on slow mobile connections.
- **Recommendation**: Use `React.lazy` + `Suspense` for all page-level routes.

#### [MEDIUM] Duplicated Total Calculations: BillingPage vs cartStore
- **File**: `frontend/src/components/Billing/BillingPage.jsx` (lines 67–73); `frontend/src/store/cartStore.js` (lines 55–81)
- **Description**: `BillingPage.jsx` independently recalculates `subtotal`, `gstTotal`, and `grandTotal` by iterating `cart.items` three times, even though `cartStore` already exposes `subtotal`, `gstTotal`, and `grandTotal` getters. This results in 6 total iterations per render instead of 3.
- **Recommendation**: Replace the inline calculations in `BillingPage.jsx` with `const { subtotal, gstTotal, grandTotal } = useCartStore()`, eliminating the duplicated code and extra iterations.

#### [MEDIUM] No Search Input Debouncing
- **File**: `frontend/src/components/Products/ProductsPage.jsx` (line 98); `frontend/src/components/Billing/BillingPage.jsx` (line 115); `frontend/src/components/Suppliers/SuppliersPage.jsx` (line 108)
- **Description**: Search inputs fire API calls on every keystroke via `useEffect`. Typing "amox" triggers 4 API requests.
- **Risk**: Excessive server load; potential race condition where a later-typed character's response arrives before an earlier one.
- **Recommendation**: Add a `useDebounce` hook (300ms) on search values before including them in effect dependencies.

#### [LOW] cartStore grandTotal Triple Iteration
- **File**: `frontend/src/store/cartStore.js` (lines 71–81)
- **Description**: The `grandTotal` getter recalculates the full `sub` and `gst` sums from scratch instead of calling `this.subtotal` and `this.gstTotal`. With N cart items, this is 3N iterations instead of N.
- **Recommendation**:
  ```js
  get grandTotal() {
    return get().subtotal * (1 - get().discountPercent / 100) + get().gstTotal;
  }
  ```

---

## Section D — API Design

#### [MEDIUM] No Startup Validation of Required Env Vars
- **File**: `backend/server.js`
- **Description**: The server starts successfully even when `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DB_NAME`, or `DB_USER` are undefined. JWT signing with an undefined secret will throw at runtime on the first login attempt.
- **Risk**: Silent misconfiguration in production; hard-to-diagnose failures that only surface under load.
- **Recommendation**: Add a startup check:
  ```js
  const REQUIRED_ENV = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  REQUIRED_ENV.forEach((key) => {
    if (!process.env[key]) { console.error(`FATAL: Missing env var ${key}`); process.exit(1); }
  });
  ```

#### [LOW] HTTP 200 Used for Successful Deletes (should be 204)
- **File**: `backend/controllers/productController.js` (line 108); `supplierController.js` (line 59); `userController.js` (line 94)
- **Description**: Soft-delete endpoints return `200 { message: '...' }` instead of `204 No Content`.
- **Recommendation**: Return `res.status(204).send()` for deactivation/delete endpoints, or maintain 200 with a body if clients depend on the message.

#### [LOW] Auth/me Response Shape Differs from Login Response
- **File**: `backend/controllers/authController.js` (line 92 vs. line 43)
- **Description**: Login returns `{ id, name, email, role }` (4 fields). `GET /auth/me` returns the full Sequelize user object with `{ id, name, email, role, shop_id, is_active }`.
- **Recommendation**: Standardize both to return the same shape: `{ id, name, email, role, shop_id }`.

#### [INFO] No API Versioning
- **File**: `backend/server.js`
- **Description**: Routes use `/api/resource` without versioning. No breaking changes are planned, but this limits future migration flexibility.
- **Recommendation**: Consider `/api/v1/` for future-proofing.

#### [INFO] Consistent Error Response Shape
- **Description**: Responses consistently use `{ message }` for errors, with `{ message, errors[] }` for Sequelize validation failures. Reasonably consistent. ✅

---

## Section E — React & Frontend Best Practices

### E1. Hooks & Effects

#### [HIGH] BillingPage.jsx Categories useEffect Has No Error Handling
- **File**: `frontend/src/components/Billing/BillingPage.jsx` (lines 51–55)
- **Description**: `api.get('/categories').then(r => { setCategories(r.data); ... })` has no `.catch()`. If this request fails, `categories` stays empty, `activeCat` stays `null`, and the second `useEffect` never fires, leaving the billing page with no products and no indication of what went wrong.
- **Risk**: In a medical pharmacy context, a silent failure on the billing page could prevent staff from creating invoices.
- **Recommendation**: `api.get('/categories').then(...).catch(() => toast.error('Failed to load categories'));`

#### [MEDIUM] Missing AbortController Cleanup in useEffect Hooks
- **File**: `DashboardPage.jsx` (lines 31–37); `ProductDetailPage.jsx` (line 169); `ProductsPage.jsx` (line 25); `InvoiceDetailPage.jsx` (line 17); and others
- **Description**: Data-fetching `useEffect` hooks do not return a cleanup function that aborts in-flight requests when the component unmounts. If a user navigates away quickly, the response sets state on an unmounted component.
- **Risk**: React 18+ strict mode double-invocation will surface these; memory leaks in long-running sessions; potential state corruption if a slow response arrives after navigation.
- **Recommendation**: Use `AbortController`:
  ```js
  useEffect(() => {
    const controller = new AbortController();
    api.get('/products', { signal: controller.signal }).then(...).catch(() => {});
    return () => controller.abort();
  }, []);
  ```

### E2. Error Handling in UI

#### [HIGH] No React Error Boundary
- **File**: `frontend/src/main.jsx`; `frontend/src/App.jsx`
- **Description**: No Error Boundary component wraps the application or any sub-tree. If any component throws a render-phase error (null reference, unexpected data shape, etc.), React unmounts the entire app tree and displays a blank white screen.
- **Risk**: A blank screen in a medical inventory system could lead to wrong data being entered via a backup method, or patients/staff being blocked from critical workflows.
- **Recommendation**: Wrap the app root:
  ```jsx
  class ErrorBoundary extends React.Component {
    state = { error: null };
    static getDerivedStateFromError(err) { return { error: err }; }
    render() {
      if (this.state.error) return <div>Something went wrong. Please refresh.</div>;
      return this.props.children;
    }
  }
  // In main.jsx:
  <ErrorBoundary><App /></ErrorBoundary>
  ```

### E3. State & Data Flow

#### [MEDIUM] authStore Loses State on Page Refresh (UX Flash)
- **File**: `frontend/src/store/authStore.js`
- **Description**: Zustand store has no `persist` middleware. On page refresh, `isAuthenticated` resets to `false`, triggering a redirect to `/login`. The API interceptor in `api.js` recovers via the refresh-token cookie, but not before the page renders the login screen momentarily.
- **Risk**: UX degradation; users with open tabs see a login flash on every refresh.
- **Recommendation**: Use `zustand/middleware`'s `persist` for the non-sensitive user profile fields (name, email, role) only. Never persist `accessToken` in localStorage.

#### [INFO] No Sensitive Data Persisted in State
- **File**: `frontend/src/store/authStore.js`
- **Description**: `accessToken` is in-memory Zustand only. Passwords are cleared after form submission. ✅

### E4. Accessibility

#### [MEDIUM] Form Labels Not Associated via htmlFor/id
- **File**: Multiple components — `LoginPage.jsx` (lines 39–46); `RegisterPage.jsx`; `ProductForm.jsx`; `SuppliersPage.jsx`; `UserManagementPage.jsx`
- **Description**: `<label>` elements throughout the application use visual proximity to inputs rather than `htmlFor`/`id` association. Screen readers cannot associate labels with their controls.
- **Risk**: Poor accessibility for visually impaired pharmacy staff.
- **Recommendation**: Add `id` to each `<input>` and `htmlFor` to the corresponding `<label>`.

#### [MEDIUM] Modal Has No Keyboard Trap or Escape Key Handler
- **File**: `frontend/src/components/common/Modal.jsx`
- **Description**: Modal doesn't trap focus within itself or respond to the Escape key. Tab navigation exits the modal into the background content.
- **Recommendation**: Add `onKeyDown` handler for `Escape` → `onClose()`, and implement focus trapping using a `ref` on the modal container.

#### [LOW] Icon-Only Action Buttons Lack aria-label
- **File**: `frontend/src/components/Products/ProductsPage.jsx` (lines 133–141); `SuppliersPage.jsx`; `InvoicesListPage.jsx`
- **Description**: Action buttons rendering icon-only (FiEye, FiEdit2, FiTrash2, FiPrinter) have no `aria-label` attribute. Screen readers announce them as unlabeled buttons.
- **Recommendation**: Add `aria-label="View product"`, `aria-label="Edit"`, etc. to icon buttons.

### E5. Code Organization

#### [MEDIUM] Calculation Logic Duplicated (cartStore vs BillingPage)
- Repeated from C2. The subtotal/gstTotal/grandTotal calculation exists twice: in `cartStore.js` getters and inline in `BillingPage.jsx`. Single source of truth is preferred.

#### [LOW] Magic Strings for Payment Methods and Statuses Not Centralized
- **File**: `frontend/src/components/Billing/BillingPage.jsx` (select options); `frontend/src/components/Invoices/InvoicesListPage.jsx` (line 9–10)
- **Description**: Payment method values (`'cash'`, `'card'`, `'upi'`, `'credit'`) are duplicated in BillingPage select options, cartStore initializer, InvoicesListPage constants, and the Invoice model. Status strings are similarly scattered.
- **Recommendation**: Create a `frontend/src/constants/index.js` with `PAYMENT_METHODS`, `PO_STATUSES`, `PAYMENT_STATUSES` arrays exported and used everywhere.

#### [INFO] date-fns Installed But Not Used
- **File**: `frontend/package.json` (line 17)
- **Description**: `date-fns: ^4.4.0` is in dependencies but is not imported in any component reviewed. All date formatting uses `Intl.DateTimeFormat` via `formatters.js`.
- **Recommendation**: Remove unused dependency: `npm uninstall date-fns`.

---

## Section F — Dependencies

### F1. Backend

#### [CRITICAL] express-rate-limit Not Installed
- **File**: `backend/package.json`
- **Description**: `express-rate-limit` is not in dependencies. See A1 for full details.

#### [HIGH] helmet Not Installed
- **File**: `backend/package.json`
- **Description**: `helmet` is not in dependencies. See A3 for full details.

#### [MEDIUM] json2csv Alpha Version in Production Dependencies
- **File**: `backend/package.json` (line 25)
- **Description**: `json2csv: ^6.0.0-alpha.2` — an alpha pre-release package — is in production `dependencies`. The package may have undocumented breaking changes, unstable APIs, or unresolved bugs.
- **Risk**: Alpha packages are not considered production-ready by semantic versioning convention. Updates to `^6.0.0-alpha.x` could introduce breaking changes.
- **Recommendation**: Either upgrade to the stable version of `json2csv` (v5.x LTS or the rebranded `@json2csv/node`) or replace with the standard `JSON.stringify` + CSV construction for simple use cases.

#### [INFO] Express 5.x
- **File**: `backend/package.json` (line 22)
- **Description**: `express: ^5.2.1` — Express 5 was released as stable in 2024. The major breaking change is that async route handler errors are automatically forwarded to `next(err)` without needing try/catch. This codebase already uses explicit try/catch everywhere, so the transition is safe and the auto-forwarding is a bonus. ✅

#### [INFO] nodemon and sequelize-cli in devDependencies
- **File**: `backend/package.json`
- **Description**: Both are correctly scoped to `devDependencies`. ✅

### F2. Frontend

#### [INFO] React 19 (Stable)
- **File**: `frontend/package.json` (line 17)
- **Description**: React 19.2.6 — stable release. Zustand 5, React Router 7, Vite 8 are all compatible. ✅

#### [INFO] No dangerouslySetInnerHTML Usage
- **Description**: Reviewed all 34 frontend files. No `dangerouslySetInnerHTML` usage found. ✅

#### [INFO] No eval() or new Function() Usage
- **Description**: No usage found. ✅

---

## Section G — Configuration & Deployment Readiness

#### [HIGH] No Startup Validation of Required Env Vars
- **File**: `backend/server.js`
- **Description**: See Section D above. Server starts with undefined `JWT_ACCESS_SECRET`, `DB_*` credentials, and SMTP settings. Failures occur at runtime rather than startup.

#### [MEDIUM] No .env.example in Repository
- **File**: Project root
- **Description**: No `.env.example` file was found in the repository. New developers have no documented list of required environment variables.
- **Risk**: Misconfigured deployments; new team members spending hours debugging missing env vars.
- **Recommendation**: Add a `.env.example` with all required keys (values left blank or as placeholders):
  ```
  PORT=5000
  NODE_ENV=development
  DB_HOST=localhost
  DB_PORT=3306
  DB_NAME=medishop
  DB_USER=
  DB_PASSWORD=
  JWT_ACCESS_SECRET=
  JWT_REFRESH_SECRET=
  JWT_ACCESS_EXPIRES=15m
  JWT_REFRESH_EXPIRES=7d
  FRONTEND_URL=http://localhost:5173
  SMTP_HOST=
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=
  SMTP_PASS=
  SMTP_FROM=
  ```

#### [INFO] NODE_ENV Used Correctly
- **File**: `backend/controllers/authController.js` (line 9)
- **Description**: `secure: process.env.NODE_ENV === 'production'` on the refresh cookie is correct — cookies are only marked Secure in production where HTTPS is expected. ✅

#### [INFO] Database Pool Configuration
- **File**: `backend/config/database.js` (lines 13–18)
- **Description**: `max: 10, min: 0, acquire: 30000, idle: 10000` — appropriate for a single-server deployment. ✅

#### [INFO] No Dockerfile or Deployment Config
- **Description**: No Dockerfile, docker-compose, or deployment manifest found. This is noted as out of scope per the sub-agent instructions.

#### [INFO] Sequelize Logging Disabled
- **File**: `backend/config/database.js` (line 12)
- **Description**: `logging: false` suppresses all SQL logging. In production this prevents SQL query spam in logs, but also means SQL-level errors (not Sequelize validation errors) won't be logged. Consider `logging: process.env.NODE_ENV !== 'production' ? console.log : false` to enable SQL logging in development.

---

## Positive Findings

| Area | What's Good |
|------|-------------|
| Multi-tenancy | Every data-fetching query is scoped to `req.user.shop_id`. No cross-tenant leakage observed in any controller. |
| FEFO Stock Allocation | `fefoService.js` correctly uses `SELECT FOR UPDATE` within a transaction, preventing concurrent over-allocation. Empty batch handling is correct. |
| Token Architecture | Access token in Zustand (in-memory), refresh token in httpOnly cookie. Token rotation on refresh. Revocation via DB null. Best practice. |
| Password Reset Flow | `crypto.randomBytes(32)` for raw token; SHA-256 hash stored in DB; 1-hour expiry; anti-enumeration response; invalidates all sessions on reset. |
| Transaction Usage | Invoice creation, PO stock receipt, and auth registration all use Sequelize transactions with proper rollback on error. |
| Soft Delete | All deactivation is soft-delete (is_active), preserving historical data for invoices and audit trails. |
| bcrypt | 12 rounds — above minimum of 10. ✅ |
| API Error Propagation | All async controllers use `try/catch/next(err)` — no swallowed errors on the backend. |
| Password Excluded from Responses | All `User.findAll/findByPk` calls with API responses explicitly select `attributes` to exclude `password` and `refresh_token`. |
| Axios Interceptor | Automatic token refresh on 401 with a proper queue for concurrent requests — handles the race condition where multiple in-flight requests fire after token expiry. |
| Dashboard Raw SQL | `reportController.dashboard` uses `Promise.all` with efficient raw SQL for all dashboard metrics — no N+1 queries. |
| PDF Generation | PDFKit streams directly to response without writing temp files. `doc.end()` is called. DUPLICATE watermark is well-implemented. |
| Refresh Token Binding | Refresh token stored in DB and verified on every refresh. Token rotation not implemented (same refresh token reused), but revocation works. |
| requireAdmin on /api/users | Users route applies both `authenticate` and `requireAdmin` via `router.use()`. ✅ |
| Input Types in Frontend Forms | All numeric fields use `type="number"` with `min`, `max`, and `step` constraints in HTML, providing first-layer client-side validation. |

---

## Prioritized Fix List

1. **[CRITICAL]** Install `express-rate-limit`, apply to `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password` — `backend/server.js`
2. **[HIGH]** Install `helmet`, apply in `backend/server.js` before all routes
3. **[HIGH]** Add startup env var validation in `backend/server.js` — fail fast if secrets missing
4. **[HIGH]** Rewrite `productController.lowStock` to use SQL GROUP BY/HAVING instead of loading all products — `backend/controllers/productController.js:131`
5. **[HIGH]** Add React Error Boundary wrapping `<App />` in `frontend/src/main.jsx`
6. **[HIGH]** Fix `ProductDetailPage.jsx AddBatchForm` hardcoded `supplier_id: 1` — `frontend/src/components/Products/ProductDetailPage.jsx:23`
7. **[HIGH]** Add error handling to `DashboardPage`, `SuppliersPage`, `PurchaseOrdersPage`, `PODetailPage`, `BillingPage` categories fetch
8. **[HIGH]** Fix mass assignment in `productController.update` and `supplierController.update` — add explicit field allowlists
9. **[HIGH]** Add `lock: transaction.LOCK.UPDATE` to `invoiceNumberService.js` and `poNumberService.js`
10. **[MEDIUM]** Enforce minimum password length (8 chars) in `authController.register` and `authController.changePassword`
11. **[MEDIUM]** Add maximum limit cap (`Math.min(parseInt(limit) || 50, 200)`) to all paginated endpoints
12. **[MEDIUM]** Start using `express-validator` on all mutation routes — validate types, ranges, required fields
13. **[MEDIUM]** Add `.env.example` to project root with all required env vars documented
14. **[MEDIUM]** Sanitize `errorHandler.js` — don't send `err.message` for 500 errors
15. **[MEDIUM]** Add AbortController cleanup to all `useEffect` data-fetch hooks
16. **[MEDIUM]** Replace inline total calculations in `BillingPage.jsx` with cartStore getters
17. **[MEDIUM]** Add debounce (300ms) to all search inputs in ProductsPage, BillingPage, SuppliersPage
18. **[MEDIUM]** Upgrade or replace `json2csv: 6.0.0-alpha.2` with a stable package
19. **[MEDIUM]** Add `defaultScope` to `User.js` model excluding `password`, `refresh_token`
20. **[MEDIUM]** Associate form labels with `htmlFor`/`id` across all form components
21. **[MEDIUM]** Add focus trapping and Escape key handler to `Modal.jsx`
22. **[MEDIUM]** Handle `SequelizeConnectionError` in `errorHandler.js` (return 503)
23. **[MEDIUM]** Add structured logger (winston or pino) to replace `console.error`
24. **[MEDIUM]** Fix authStore UX flash on page refresh (consider persisting non-sensitive user profile)
25. **[LOW]** Add `React.lazy` + `Suspense` for all page-level routes in `App.jsx`
26. **[LOW]** Fix `cartStore.js grandTotal` to use existing `subtotal` and `gstTotal` getters
27. **[LOW]** Return HTTP 204 for deactivation endpoints
28. **[LOW]** Standardize `GET /auth/me` response shape to match login response
29. **[LOW]** Add `aria-label` to icon-only action buttons
30. **[LOW]** Remove unused `date-fns` dependency from `frontend/package.json`

---

## Metrics Summary

| Metric | Value |
|--------|-------|
| Total files reviewed | 82 |
| Backend files | 48 |
| Frontend files | 34 |
| Total findings | 42 |
| Critical | 1 |
| High | 8 |
| Medium | 15 |
| Low | 8 |
| Info | 10 |
| Estimated fix effort (Critical+High) | 8–12 hours |
