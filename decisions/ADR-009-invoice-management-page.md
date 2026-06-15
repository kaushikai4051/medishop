# ADR-009: Invoice Management Page and Duplicate PDF Reprint

**Date:** 2026-06-01  
**Status:** Accepted

## Decision

Add a dedicated **Invoices** section (route `/invoices`) separate from the POS Billing screen. It provides a searchable, paginated list of all invoices and a **duplicate reprint** feature that generates a PDF with a "DUPLICATE COPY" watermark.

## Context

Previously invoices could only be reached from the Billing POS screen via `/billing/:id`. There was no way to browse historical invoices, search by customer, filter by date range or payment method, or reprint a receipt after the sale was completed. Cashiers and admins needed a standalone invoice register.

The reprint requirement came with a compliance concern: a reprinted invoice must be clearly marked as a copy so it cannot be mistaken for an original receipt (relevant for GST audit trails).

## Route and Component Structure

```
/invoices            → Invoices/InvoicesListPage.jsx   (new list view)
/invoices/:id        → Invoices/InvoiceDetailPage.jsx  (detail + reprint)
/billing/:id         → Invoices/InvoiceDetailPage.jsx  (same component, legacy route kept)
```

Both `/invoices/:id` and `/billing/:id` share the same `InvoiceDetailPage` component. The back button uses `navigate(-1)` so it correctly returns to whichever list the user came from.

## Search and Filter Design

Server-side filters (passed as query params to `GET /api/invoices`):
- `search` — `invoice_number LIKE %value%`
- `from` / `to` — `sale_date` date range
- `payment_method` — exact match on ENUM column
- `payment_status` — exact match on ENUM column

Client-side filter:
- `customer` — applied in the component after the API response, because `customer_name` is a free-text field and adding a DB LIKE index for it is deferred to a later optimisation pass.

The list no longer pre-filters `is_cancelled: false`; cancelled invoices are shown with a visual indicator so staff can see the full history.

## Duplicate PDF Watermark

```
GET /api/invoices/:id/pdf?duplicate=true
```

`pdfService` receives an `isDuplicate` flag and applies two layers:

1. **Diagonal watermark**: "DUPLICATE" text, font size 72, red (`#cc0000`), 7% opacity, rotated −45° around the page centre. Low opacity ensures readability of the invoice content beneath it.
2. **Header label**: "DUPLICATE COPY" printed in red below the "INVOICE" heading, distinguishable at a glance even before scrolling.

## Alternatives Considered

- **Integrate into the Billing page**: Would clutter the POS interface with list/filter UI that cashiers don't need during a sale. Separate routes keep the billing workflow fast.
- **Watermark via a PDF overlay library**: More precise but adds a dependency. PDFKit's built-in `rotate` + `opacity` achieves the same visual result.
- **Separate DB table for reprint audit log**: Useful for strict compliance but out of scope; a future ADR can address it.
- **"Void" stamp instead of "Duplicate"**: "Void" implies the document is invalid. "Duplicate Copy" correctly communicates that the original exists and this is a copy.

## Consequences

- `invoiceController.list` now returns cancelled invoices by default; callers that want only active invoices should pass `payment_status=paid` or filter client-side.
- `InvoicesListPage` is the new canonical invoice register; `billing/:id` is retained as a legacy URL so existing bookmarks and deep-links don't break.
- `Sidebar` gains an "Invoices" nav item (`FiList`) between Billing and Reports; accessible to both admin and staff roles.
- PDF filename changes to `invoice-{number}-duplicate.pdf` when `?duplicate=true` to distinguish browser download history.
