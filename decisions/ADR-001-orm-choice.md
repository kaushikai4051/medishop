# ADR-001: ORM Choice — Sequelize

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Use **Sequelize** (v6) as the ORM for all database interactions.

## Context
The system has 12+ tables with complex FK relationships (Product → Category, StockBatch → Product, InvoiceItem → StockBatch, etc.). The billing operation requires an atomic transaction spanning invoice creation, invoice_items insertion, and multiple stock_batch quantity decrements. The near-expiry alert and stock valuation reports require multi-table aggregation queries.

## Alternatives Considered
- **Raw `mysql2`**: Works for simple CRUD but multi-table join chains become unmaintainable at this schema size. No built-in transaction wrapper.
- **Prisma**: Cleaner syntax but requires TypeScript conventions and has edge cases with MySQL DECIMAL types. Steeper initial setup.
- **Knex**: Query builder without model layer — still requires manual mapping.

## Rationale
Sequelize provides:
- `sequelize.transaction()` wrapper for atomic billing operations (FEFO + invoice create + stock deduct)
- `SELECT ... FOR UPDATE` row-level locking via `transaction.LOCK.UPDATE` to prevent concurrent-sale race conditions
- Model associations enabling `include` joins without raw SQL
- `sequelize-cli` migration files for schema version control

## Consequences
- All models defined as Sequelize `Model` subclasses in `backend/models/`
- All associations declared in `backend/models/index.js` (the single source of truth)
- Run migrations with `npx sequelize-cli db:migrate` in numeric order (001–012)
- Never reorder or rename migration files after initial run
