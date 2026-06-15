# ADR-007: Per-Item GST and Discount on Invoices

**Date:** 2026-06-01  
**Status:** Accepted

## Decision

Calculate **GST and discount at the invoice-item level**, storing `gst_percent`, `gst_amount`, and `discount_percent` on each `invoice_items` row. The invoice-level `tax_amount` is the sum of all item GST amounts. A separate bill-level `discount_percent` can additionally reduce the pre-GST subtotal.

## Context

Indian medical shops are required to show GST breakdowns per item on invoices (each medicine carries its own HSN code and GST rate — 0%, 5%, or 12%). Previously `tax_amount` on the invoice was always `0`. Cashiers also needed the ability to give item-specific discounts (e.g., 10% off a particular branded drug) in addition to an overall bill discount.

## Calculation Chain (per item)

```
base_amount     = quantity × unit_price
discount_amount = base_amount × (item_discount_percent / 100)
taxable_amount  = base_amount − discount_amount          ← GST applied after item discount
gst_amount      = taxable_amount × (gst_percent / 100)   ← rate sourced from products.gst_percent
total_price     = taxable_amount + gst_amount
```

## Invoice Totals

```
subtotal          = Σ taxable_amount (pre-GST, post-item-discount)
bill_discount_amt = subtotal × (invoice.discount_percent / 100)
tax_amount        = Σ gst_amount  (fixed at time of sale)
grand_total       = subtotal − bill_discount_amt + tax_amount
```

## Alternatives Considered

- **GST inclusive in `sale_price`**: Common for over-the-counter pharmacy sales where MRP already includes GST. Rejected because the shop needs to display GST as a separate line on the invoice for B2B compliance.
- **Single global GST rate on the invoice**: Simpler, but incorrect — different medicines carry different rates and mixing them produces wrong tax totals.
- **Bill-level discount applied before GST**: In India, cash/trade discounts given after the sale reduce the taxable value. We apply the bill-level discount to the subtotal (pre-GST) so it correctly reduces the GST base, treating it as a trade discount.

## Schema Changes

Migration `017-add-gst-to-invoice-items.js`:
```sql
ALTER TABLE invoice_items
  ADD COLUMN gst_percent DECIMAL(5,2) DEFAULT 0 AFTER discount_percent,
  ADD COLUMN gst_amount  DECIMAL(12,2) DEFAULT 0 AFTER gst_percent;
```

The `gst_percent` is **snapshot at sale time** (copied from `products.gst_percent`), not a FK. This ensures historical invoices remain accurate if the product's tax rate changes later.

## Consequences

- `invoiceController.create` does one product lookup per item (already needed for shop validation); `gst_percent` is read from the same result — no extra query.
- `pdfService` table expanded to show: `#`, `Product`, `Qty`, `Rate`, `Disc%`, `GST%`, `GST Amt`, `Total`. Batch/expiry moved to a compact sub-row to preserve horizontal space.
- Frontend cart stores `gst_percent` per item; `BillingPage` shows a live GST line in the totals panel.
- `InvoiceDetailPage` conditionally shows Disc% and GST columns only when at least one item has non-zero values (keeps the table clean for zero-tax invoices).
