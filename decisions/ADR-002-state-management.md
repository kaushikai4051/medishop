# ADR-002: Frontend State Management — Zustand

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Use **Zustand** (v4) for client-side state management, with modular stores per domain.

## Context
The application has several distinct state slices that multiple components need simultaneously:
- Auth state (access token, user profile) — needed by Axios interceptor, Sidebar, PrivateRoute
- Cart state (billing POS items, discount, customer info) — needed by BillingPage sub-components
- Alert counts (low-stock, near-expiry) — needed by Sidebar badge, DashboardPage

## Alternatives Considered
- **React Context + useReducer**: Sufficient for auth alone, but multiple contexts or a God-context becomes unwieldy when cart and alert state are added. Causes unnecessary re-renders across unrelated components.
- **Redux Toolkit**: Well-suited for complex state but has significant boilerplate overhead for a single-admin app. RTK Query would overlap with manual Axios calls.

## Rationale
Zustand provides:
- Minimal boilerplate (no providers, no reducers unless needed)
- Selector-based subscription (components only re-render when their slice changes)
- `persist` middleware for optional localStorage persistence (used for cart draft recovery)
- Easy to test stores in isolation

## Store Breakdown
| Store | File | Purpose |
|-------|------|---------|
| `useAuthStore` | `src/store/authStore.js` | Access token (in memory), user object, setAuth/clearAuth |
| `useCartStore` | `src/store/cartStore.js` | POS cart items, discount, customer info, cart totals |
| `useAlertStore` | `src/store/alertStore.js` | lowStockCount, nearExpiryCount for sidebar badges |

## Consequences
- Access token stored in Zustand memory (NOT localStorage) — cleared on page refresh; the refresh interceptor in `api.js` handles re-acquisition via httpOnly cookie
- Server state (product lists, invoices, etc.) is NOT in Zustand — fetched fresh per page with `useEffect` + Axios
