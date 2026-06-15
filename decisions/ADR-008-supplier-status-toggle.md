# ADR-008: Supplier Active/Inactive Toggle

**Date:** 2026-06-01  
**Status:** Accepted

## Decision

Add a dedicated `PUT /api/suppliers/:id/toggle` endpoint that flips `is_active` on the `suppliers` row. The UI exposes an Active / Inactive / All filter and a per-row toggle button rather than a delete button.

## Context

The `suppliers` table already had an `is_active` column (default `true`) and the existing `DELETE /api/suppliers/:id` soft-deactivated by setting `is_active = false`. However there was no way to **reactivate** a supplier, and no way to view only inactive suppliers in the UI. A supplier that was mistakenly deactivated had to be fixed directly in the database.

## Alternatives Considered

- **Reuse `PUT /api/suppliers/:id` with `{ is_active: true/false }` in the body**: Works, but the existing update handler accepts arbitrary `req.body` fields which creates an unintended surface for toggling status from the edit form. A dedicated route makes intent explicit and auditable.
- **Hard delete**: Destroys purchase order history and product links. Ruled out entirely — suppliers are referenced by `purchase_orders` and `products`.
- **Status field with more values (e.g., `suspended`, `blacklisted`)**: Over-engineering for the current requirement. A boolean toggle is sufficient; additional states can be added later.

## API Design

```
PUT /api/suppliers/:id/toggle
  → reads supplier.is_active
  → writes !supplier.is_active
  → responds { message: "Supplier activated|deactivated", supplier }
```

Route order in `routes/suppliers.js`: `PUT /:id/toggle` must be registered **before** `PUT /:id`; Express matches routes top-to-bottom and `:id` would otherwise capture the literal string `"toggle"`.

## UI Behaviour

- **Filter tabs** (All / Active / Inactive) pass `?active=true|false` to `GET /api/suppliers`. The `list` controller already supported this param.
- **`FiPower` icon button** per row: hovers red for active suppliers (deactivate action), green for inactive (activate action).
- **Inactive rows** rendered at 60% opacity — visible but visually de-emphasised.
- **ConfirmDialog** message and button label are context-aware: "Deactivate … will no longer appear in active lists" vs "Activate … will be available for new purchase orders".

## Consequences

- No migration required — `is_active` column already exists.
- The legacy `DELETE /api/suppliers/:id` endpoint still works (soft-deactivates) for backward compatibility but the UI no longer exposes it.
- Purchase orders and products retain their `supplier_id` FK regardless of supplier status; inactive suppliers remain visible in PO history.
