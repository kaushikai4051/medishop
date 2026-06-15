# ADR-006: Multi-Shop User Registration

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Introduce a **`shops` table** and add `shop_id` to `users`. Provide a public `/auth/register` endpoint that atomically creates a new shop + admin account. Admins manage their shop's users via a protected `/api/users` resource.

## Context
The original system assumed a single shop / single admin. Multiple medical shop owners need isolated admin accounts so each operator can manage their own inventory independently under one deployed instance.

## Scope (what changes)
- New `shops` table: name, address, phone, is_active.
- `users.shop_id` foreign key (added via migration 014; existing rows left NULL for safety).
- Three new roles supported in the ENUM already present: `admin` continues to mean shop-level admin; a future `superadmin` role is reserved but not implemented yet.
- Registration is **self-serve**: any visitor can create a new shop + admin account. The shop admin then creates staff accounts from the Settings > Users panel.
- Data isolation: all existing queries that read shop-specific data will be filtered by `req.user.shop_id` in a future pass. For now only user management is scoped.

## Alternatives Considered
- **Super admin creates shops**: Requires a bootstrapped super-admin account and an admin UI. Adds setup friction before the first shop can log in.
- **Per-shop deployment**: Each shop gets its own running server. Simple isolation but operationally expensive; ruled out.

## API Surface

```
POST /api/auth/register          Public — creates shop + admin user
GET  /api/users                  Admin — list users in own shop
POST /api/users                  Admin — create staff user in own shop
PUT  /api/users/:id              Admin — update user in own shop
DELETE /api/users/:id            Admin — deactivate user in own shop
```

## Consequences
- `requireAdmin` middleware added; all `/api/users` routes use it.
- Registration page linked from LoginPage ("Register new shop").
- Sidebar gains a "Users" nav item visible only to admins.
- Future work: add `shop_id` filter to products/invoices/PO queries for full tenant isolation.
