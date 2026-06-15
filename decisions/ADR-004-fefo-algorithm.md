# ADR-004: Stock Dispatch Algorithm — Application-Layer FEFO with Row Locking

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Implement **FEFO (First Expiry First Out)** batch selection in application code (`fefoService.js`) using `SELECT ... FOR UPDATE` row-level locking within a Sequelize transaction.

## Context
When a customer buys N units of a medicine, the system must automatically select which stock batch(es) to deduct from. Medical best practice is FEFO — consume the batch with the nearest expiry date first to minimize waste and expired-stock incidents.

## Alternatives Considered
- **MySQL trigger on `invoice_items` INSERT**: Triggers are hidden in the DB, hard to test, and don't support conditional logic cleanly. Debugging a trigger-caused race condition is painful.
- **FIFO (First In First Out)**: Uses batch creation date instead of expiry. Worse for medical use — a new batch with short expiry could sit behind an older batch with longer expiry.
- **Manual batch selection by user**: Burden on the cashier; inconsistent; defeats automation purpose.

## Algorithm (fefoService.js)

```
fefoAllocate(productId, quantityNeeded, transaction):
  1. Query StockBatch WHERE product_id = productId
                      AND quantity_remaining > 0
                      AND expiry_date >= TODAY
       ORDER BY expiry_date ASC
       WITH LOCK (transaction.LOCK.UPDATE)   ← row-level lock prevents concurrent race
  
  2. IF SUM(quantity_remaining across all batches) < quantityNeeded:
       THROW InsufficientStockError(productId, quantityNeeded, available)
  
  3. allocation = []
     remaining = quantityNeeded
     FOR each batch in order:
       take = MIN(batch.quantity_remaining, remaining)
       allocation.push({ stock_batch_id, batch_number, expiry_date, quantity_allocated: take, unit_cost })
       remaining -= take
       IF remaining == 0: BREAK
  
  4. RETURN allocation
```

The calling invoice controller:
- Calls fefoAllocate for each cart item inside a single `sequelize.transaction()`
- Creates `invoice` row
- Creates `invoice_items` rows (one per allocation entry)
- Decrements `stock_batches.quantity_remaining` for each allocated batch
- All in the same transaction — atomic commit or full rollback

## Consequences
- `FOR UPDATE` lock means concurrent sales of the same product serialize correctly
- Expired batches (`expiry_date < TODAY`) are excluded from FEFO allocation; they appear in the expiry report instead
- `fefoService.js` is a pure allocation calculator with no DB writes — all writes happen in the invoice controller, making the service unit-testable with mock data
- Invoice cancellation reverses: `quantity_remaining += quantity` on each referenced `stock_batch_id` in `invoice_items`
