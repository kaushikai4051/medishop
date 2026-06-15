# ADR-005: Category Handling — DB Table with Seed Data

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Store the 9 item categories as rows in a `categories` DB table, seeded during migration. Products have a `category_id` FK.

## Context
The 9 categories are: Tablets/Capsules, Syrups, Injections, Salines, Eyedrops, Ointments, Baby Foods, Surgical Items, Miscellaneous.

## Alternatives Considered
- **Hardcoded enum in application code**: Adding a 10th category requires a code deployment. Frontend tab list hardcoded in JSX. No DB referential integrity.
- **Hardcoded ENUM column on `products` table**: MySQL ENUM requires an `ALTER TABLE` for new values. Risky on a production table.

## Rationale
A seeded `categories` table:
- Frontend fetches categories via `GET /api/categories` — the tab bar renders dynamically from data
- Products have `category_id INT FK → categories(id)` — DB enforces referential integrity
- Adding a new category = inserting a row + optionally a new migration seeder; zero code changes
- Consistent with how other entities (suppliers, products) are handled

## Seed Data (Migration 002 Seeder)

| id | name | slug | sort_order |
|----|------|------|-----------|
| 1 | Tablets/Capsules | tablets | 1 |
| 2 | Syrups | syrups | 2 |
| 3 | Injections | injections | 3 |
| 4 | Salines | salines | 4 |
| 5 | Eyedrops | eyedrops | 5 |
| 6 | Ointments | ointments | 6 |
| 7 | Baby Foods | babyfoods | 7 |
| 8 | Surgical Items | surgical | 8 |
| 9 | Miscellaneous | misc | 9 |

## Consequences
- `GET /api/categories` is the only unauthenticated (or lightly cached) route — it changes rarely
- Frontend `CategoryTabBar` component always fetches fresh from API on mount; can be cached with a short TTL if performance requires
- Do not allow DELETE on categories (FK constraint would block anyway); only allow name/icon edits
