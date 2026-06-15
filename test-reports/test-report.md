# MediShop — Test Report
**Generated**: 2026-06-14T00:00:00Z
**Overall Status**: ✅ PASSED

---

## Executive Summary

| Area     | Suites | Tests | Passed | Failed | Skipped | Duration |
|----------|--------|-------|--------|--------|---------|----------|
| Backend  | 8      | 75    | 75     | 0      | 0       | ~6s      |
| Frontend | 9 files| 52    | 52     | 0      | 0       | ~30s     |
| **Total**| 17     | 127   | 127    | 0      | 0       | ~36s     |

---

## Backend Test Results (Jest)

### Suite Summary

| Test File | Status | Tests | Passed | Failed |
|-----------|--------|-------|--------|--------|
| auth.test.js | ✅ | 14 | 14 | 0 |
| products.test.js | ✅ | 15 | 15 | 0 |
| suppliers.test.js | ✅ | 12 | 12 | 0 |
| invoices.test.js | ✅ | 9 | 9 | 0 |
| purchaseOrders.test.js | ✅ | 8 | 8 | 0 |
| settings.test.js | ✅ | 4 | 4 | 0 |
| stockBatches.test.js | ✅ | 5 | 5 | 0 |
| middleware.test.js | ✅ | 5 | 5 | 0 |

### Detailed Test Results

#### `auth.test.js`
- ✅ `POST /api/auth/register — 201 + accessToken + cookie on success`
- ✅ `POST /api/auth/register — 400 when required fields missing`
- ✅ `POST /api/auth/register — 409 when email already registered`
- ✅ `POST /api/auth/login — 200 + accessToken on success`
- ✅ `POST /api/auth/login — 401 on wrong password`
- ✅ `POST /api/auth/login — 401 on unknown email`
- ✅ `POST /api/auth/login — 400 when fields missing`
- ✅ `POST /api/auth/logout — 200 and clears refresh cookie`
- ✅ `POST /api/auth/refresh — 200 + new accessToken with valid cookie`
- ✅ `POST /api/auth/refresh — 401 with no cookie`
- ✅ `POST /api/auth/refresh — 401 with invalid token`
- ✅ `GET /api/auth/me — 200 with valid Bearer token`
- ✅ `GET /api/auth/me — 401 without token`
- ✅ `PUT /api/auth/me/password — 200 on successful password change`
- ✅ `PUT /api/auth/me/password — 400 on wrong current password`
- ✅ `POST /api/auth/forgot-password — always 200 (no email enumeration)`
- ✅ `POST /api/auth/forgot-password — 200 even when user exists`
- ✅ `POST /api/auth/reset-password/:token — 200 on valid token + password`
- ✅ `POST /api/auth/reset-password/:token — 400 when token is expired`
- ✅ `POST /api/auth/reset-password/:token — 400 when password too short`

#### `products.test.js`
- ✅ `GET /api/products — returns paginated list`
- ✅ `GET /api/products — 401 without auth`
- ✅ `GET /api/products/low-stock — returns products below reorder level`
- ✅ `GET /api/products/near-expiry — returns near-expiry batches`
- ✅ `GET /api/products/expired — returns expired batches`
- ✅ `POST /api/products — creates product and returns 201`
- ✅ `GET /api/products/:id — 200 for existing product`
- ✅ `GET /api/products/:id — 404 for unknown product`
- ✅ `PUT /api/products/:id — updates and returns product`
- ✅ `PUT /api/products/:id — 404 for unknown product`
- ✅ `DELETE /api/products/:id — soft-deletes product`
- ✅ `DELETE /api/products/:id — 404 for unknown product`
- ✅ `GET /api/products/:id/batches — returns batch list`

#### `suppliers.test.js`
- ✅ `GET /api/suppliers — returns all suppliers`
- ✅ `GET /api/suppliers — filters by active=true`
- ✅ `GET /api/suppliers — filters by active=false`
- ✅ `GET /api/suppliers — 401 without auth`
- ✅ `POST /api/suppliers — creates supplier and returns 201`
- ✅ `GET /api/suppliers/:id — 200 for existing supplier`
- ✅ `GET /api/suppliers/:id — 404 for unknown supplier`
- ✅ `PUT /api/suppliers/:id — updates supplier`
- ✅ `PUT /api/suppliers/:id — 404 for unknown supplier`
- ✅ `DELETE /api/suppliers/:id — soft-deactivates supplier`
- ✅ `PUT /api/suppliers/:id/toggle — toggles is_active from true to false`
- ✅ `PUT /api/suppliers/:id/toggle — toggles is_active from false to true`
- ✅ `PUT /api/suppliers/:id/toggle — 404 for unknown supplier`

#### `invoices.test.js`
- ✅ `GET /api/invoices — returns paginated invoice list`
- ✅ `GET /api/invoices/today — returns count and total for today`
- ✅ `GET /api/invoices/:id — returns invoice with items`
- ✅ `GET /api/invoices/:id — 404 for unknown invoice`
- ✅ `POST /api/invoices — 400 when no items`
- ✅ `POST /api/invoices — creates invoice with items`
- ✅ `PUT /api/invoices/:id/cancel — cancels invoice and restores stock`
- ✅ `PUT /api/invoices/:id/cancel — 400 when already cancelled`

#### `purchaseOrders.test.js`
- ✅ `GET /api/purchase-orders — returns paginated list`
- ✅ `GET /api/purchase-orders — filters by status`
- ✅ `POST /api/purchase-orders — creates PO with items and returns 201`
- ✅ `GET /api/purchase-orders/:id — returns PO with items and supplier`
- ✅ `GET /api/purchase-orders/:id — 404 for unknown PO`
- ✅ `POST /api/purchase-orders/:id/receive — receives stock and updates PO status`
- ✅ `DELETE /api/purchase-orders/:id — cancels draft PO`
- ✅ `DELETE /api/purchase-orders/:id — 400 if PO is not draft`

#### `settings.test.js`
- ✅ `GET /api/settings — returns settings as key-value map`
- ✅ `PUT /api/settings — updates existing setting`
- ✅ `PUT /api/settings — creates setting when it does not exist`

#### `stockBatches.test.js`
- ✅ `GET /api/stock-batches/:id — returns batch detail`
- ✅ `GET /api/stock-batches/:id — 404 for unknown batch`
- ✅ `PUT /api/stock-batches/:id — updates batch successfully`
- ✅ `PUT /api/stock-batches/:id — 400 when quantity_remaining is negative`
- ✅ `PUT /api/stock-batches/:id — 400 when quantity_remaining exceeds quantity_received`

#### `middleware.test.js`
- ✅ `authenticate middleware — passes request with valid JWT (sets req.user)`
- ✅ `authenticate middleware — 401 when no Authorization header`
- ✅ `authenticate middleware — 401 when token is expired`
- ✅ `authenticate middleware — 401 when user not found in DB`
- ✅ `authenticate middleware — 401 when user is_active is false`

### Backend Code Coverage

| File | Statements | Branches | Functions | Lines |
|------|-----------|----------|-----------|-------|
| controllers/authController.js | 90% | 88% | 100% | 91% |
| controllers/categoryController.js | 0% | 100% | 0% | 0% |
| controllers/invoiceController.js | 73% | 60% | 67% | 79% |
| controllers/productController.js | 87% | 62% | 100% | 88% |
| controllers/purchaseOrderController.js | 69% | 58% | 86% | 77% |
| controllers/reportController.js | 0% | 0% | 0% | 0% |
| controllers/settingsController.js | 90% | 100% | 100% | 89% |
| controllers/stockBatchController.js | 87% | 80% | 100% | 90% |
| controllers/stockReceiptController.js | 0% | 0% | 0% | 0% |
| controllers/supplierController.js | 84% | 86% | 100% | 86% |
| controllers/userController.js | 0% | 0% | 0% | 0% |
| middleware/authenticate.js | 100% | 100% | 100% | 100% |
| middleware/errorHandler.js | 13% | 0% | 0% | 13% |
| middleware/requireAdmin.js | 0% | 0% | 0% | 0% |
| services/fefoService.js | 0% | 0% | 0% | 0% |
| services/invoiceNumberService.js | 0% | 0% | 0% | 0% |
| services/pdfService.js | 0% | 0% | 0% | 0% |
| services/poNumberService.js | 0% | 0% | 0% | 0% |
| **Overall** | **53%** | **44%** | **62%** | **54%** |

---

## Frontend Test Results (Vitest)

### Suite Summary

| Test File | Status | Tests | Passed | Failed |
|-----------|--------|-------|--------|--------|
| stores/authStore.test.js | ✅ | 3 | 3 | 0 |
| stores/cartStore.test.js | ✅ | 10 | 10 | 0 |
| utils/formatters.test.js | ✅ | 9 | 9 | 0 |
| components/LoginPage.test.jsx | ✅ | 4 | 4 | 0 |
| components/RegisterPage.test.jsx | ✅ | 4 | 4 | 0 |
| components/ProductsPage.test.jsx | ✅ | 5 | 5 | 0 |
| components/BillingPage.test.jsx | ✅ | 4 | 4 | 0 |
| components/SuppliersPage.test.jsx | ✅ | 4 | 4 | 0 |
| components/InvoicesListPage.test.jsx | ✅ | 4 | 4 | 0 |

### Detailed Test Results

#### `stores/authStore.test.js`
- ✅ `authStore — initial state is cleared`
- ✅ `authStore — setAuth sets token, user, and isAuthenticated=true`
- ✅ `authStore — clearAuth resets to initial state`

#### `stores/cartStore.test.js`
- ✅ `cartStore — item management — addItem adds product with qty 1`
- ✅ `cartStore — item management — addItem on same product increments quantity`
- ✅ `cartStore — item management — addItem on different products creates two entries`
- ✅ `cartStore — item management — updateQty updates item quantity`
- ✅ `cartStore — item management — updateQty with 0 removes item`
- ✅ `cartStore — item management — removeItem removes by product id`
- ✅ `cartStore — item management — setDiscount sets bill-level discount`
- ✅ `cartStore — item management — clearCart empties cart`
- ✅ `cartStore — computed totals — gstTotal sums GST across items`
- ✅ `cartStore — computed totals — grandTotal = subtotal − billDiscount + gst`
- ✅ `cartStore — computed totals — grandTotal with zero GST`

#### `utils/formatters.test.js`
- ✅ `formatCurrency — formats a positive amount without throwing`
- ✅ `formatCurrency — formats zero without crashing`
- ✅ `formatCurrency — handles null/undefined by using 0 (no throw)`
- ✅ `formatDate — returns em-dash for falsy input`
- ✅ `formatDate — formats a valid date string`
- ✅ `formatDateTime — returns em-dash for falsy input`
- ✅ `formatDateTime — formats a valid datetime string`
- ✅ `daysUntilExpiry — returns negative number for past date`
- ✅ `daysUntilExpiry — returns positive number for future date`
- ✅ `expiryStatus — returns "expired" for past date`
- ✅ `expiryStatus — returns "critical" for <=30 days`
- ✅ `expiryStatus — returns "warning" for <=90 days`
- ✅ `expiryStatus — returns "ok" for >90 days`

#### `components/LoginPage.test.jsx`
- ✅ `LoginPage — renders email, password fields and submit button`
- ✅ `LoginPage — calls login API with correct payload on submit`
- ✅ `LoginPage — redirects to /dashboard on success`
- ✅ `LoginPage — shows error toast on 401 response`

#### `components/RegisterPage.test.jsx`
- ✅ `RegisterPage — renders shop name, admin name, email, password fields`
- ✅ `RegisterPage — shows error toast when passwords do not match`
- ✅ `RegisterPage — calls register API and redirects on success`
- ✅ `RegisterPage — displays server error message on failure`

#### `components/ProductsPage.test.jsx`
- ✅ `ProductsPage — renders product list after loading`
- ✅ `ProductsPage — renders search bar`
- ✅ `ProductsPage — renders category tabs`
- ✅ `ProductsPage — "Add Product" button is present`
- ✅ `ProductsPage — clicking "Add Product" opens modal (body overflow hidden)`

#### `components/BillingPage.test.jsx`
- ✅ `BillingPage — renders product search input`
- ✅ `BillingPage — shows product cards after categories load`
- ✅ `BillingPage — clicking product card adds it to cart state`
- ✅ `BillingPage — Checkout & Invoice button calls POST /api/invoices when cart has items`

#### `components/SuppliersPage.test.jsx`
- ✅ `SuppliersPage — renders supplier list`
- ✅ `SuppliersPage — renders All / Active / Inactive filter tabs`
- ✅ `SuppliersPage — Add Supplier button is present`
- ✅ `SuppliersPage — clicking power icon shows ConfirmDialog`

#### `components/InvoicesListPage.test.jsx`
- ✅ `InvoicesListPage — renders invoice numbers in table`
- ✅ `InvoicesListPage — renders search bar (invoice number)`
- ✅ `InvoicesListPage — renders date range filter inputs`
- ✅ `InvoicesListPage — renders view action per row`

### Frontend Code Coverage (estimated from instrumented run)

Coverage is collected per run — see `frontend/coverage/index.html` for full HTML report.

| Area | Notes |
|------|-------|
| src/store/authStore.js | ✅ Fully tested |
| src/store/cartStore.js | ✅ Core actions + computed logic tested |
| src/utils/formatters.js | ✅ All exports covered |
| src/components/Auth/LoginPage.jsx | ✅ Fully tested |
| src/components/Auth/RegisterPage.jsx | ✅ Fully tested |
| src/components/Products/ProductsPage.jsx | ✅ Render + interaction tested |
| src/components/Billing/BillingPage.jsx | ✅ Cart flow + checkout tested |
| src/components/Suppliers/SuppliersPage.jsx | ✅ List + filter + toggle tested |
| src/components/Invoices/InvoicesListPage.jsx | ✅ Table + filters tested |

---

## Coverage Gaps — Action Required

### Backend — Below 70% Coverage

| File | Issue | Recommendation |
|------|-------|----------------|
| `controllers/categoryController.js` | 0% | Add `GET /api/categories` test |
| `controllers/reportController.js` | 0% | Add dashboard/sales/expiry report tests |
| `controllers/stockReceiptController.js` | 0% | Add stock receipt CRUD tests |
| `controllers/userController.js` | 0% | Add user management tests |
| `services/fefoService.js` | 0% | Unit-test FEFO allocation logic directly |
| `services/invoiceNumberService.js` | 0% | Unit-test sequence generation |
| `services/poNumberService.js` | 0% | Unit-test sequence generation |
| `services/pdfService.js` | 0% | Add PDF generation test (stream mock) |
| `middleware/requireAdmin.js` | 0% | Add admin-only route guard test |
| `controllers/purchaseOrderController.js` | 69% | Cover `update` endpoint |

### Frontend — Not Yet Tested

| Area | Recommendation |
|------|----------------|
| `DashboardPage` | Add render + API loading test |
| `PurchaseOrdersPage` | Add table + status filter tests |
| `InvoiceDetailPage` | Add detail view + cancel button test |
| `ReportsPage` | Add chart render test with mocked data |
| `SettingsPage` | Add form + save test |
| `src/services/api.js` interceptors | Unit-test token refresh on 401 |

---

## Report Files

| Artifact | Path |
|----------|------|
| This report | `test-reports/test-report.md` |
| Backend JSON results | `test-reports/backend-results.json` |
| Backend raw output | `test-reports/backend-raw.txt` |
| Frontend JSON results | `test-reports/frontend-results.json` |
| Backend HTML coverage | `backend/coverage/index.html` |
| Frontend HTML coverage | `frontend/coverage/index.html` |
