const PDFDocument = require('pdfkit');

function fmt(val) {
  return parseFloat(val || 0).toFixed(2);
}

function generateInvoicePDF(invoice, shopInfo, res, isDuplicate = false) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  const filename = isDuplicate
    ? `invoice-${invoice.invoice_number}-duplicate.pdf`
    : `invoice-${invoice.invoice_number}.pdf`;
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);

  // Diagonal watermark for duplicate copies
  if (isDuplicate) {
    doc.save();
    doc.opacity(0.07);
    doc.fontSize(72).font('Helvetica-Bold').fillColor('#cc0000');
    doc.rotate(-45, { origin: [297, 421] });
    doc.text('DUPLICATE', 0, 390, { align: 'center', width: 595 });
    doc.restore();
  }

  // Column x-positions (usable width: 40–555 = 515pt)
  const C = {
    num:    40,   // #
    name:   58,   // Product  (width ~130)
    qty:    192,  // Qty      (width ~28)
    rate:   224,  // Rate     (width ~45)
    disc:   272,  // Disc%    (width ~38)
    gstPct: 313,  // GST%     (width ~38)
    gstAmt: 354,  // GST Amt  (width ~55)
    total:  555,  // Total    (right-align)
  };

  // ── Header ──────────────────────────────────────────────────────────────
  doc.fontSize(18).font('Helvetica-Bold').text(shopInfo.shop_name || 'Medical Shop', 40, 40);
  doc.fontSize(9).font('Helvetica').text(shopInfo.shop_address || '', 40, 62);
  doc.text(`Phone: ${shopInfo.shop_phone || ''}`, 40, 74);

  doc.fontSize(14).font('Helvetica-Bold').text('INVOICE', 430, 40);
  if (isDuplicate) {
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#cc0000').text('DUPLICATE COPY', 430, 56);
    doc.fillColor('#000000');
    doc.fontSize(9).font('Helvetica').text(`No: ${invoice.invoice_number}`, 430, 68);
    doc.text(`Date: ${invoice.sale_date}`, 430, 80);
  } else {
    doc.fontSize(9).font('Helvetica').text(`No: ${invoice.invoice_number}`, 430, 58);
    doc.text(`Date: ${invoice.sale_date}`, 430, 70);
  }

  doc.moveTo(40, 90).lineTo(555, 90).stroke();

  // ── Bill To ──────────────────────────────────────────────────────────────
  doc.fontSize(9).font('Helvetica-Bold').text('Bill To:', 40, 100);
  doc.font('Helvetica').text(invoice.customer_name || 'Walk-in Customer', 40, 112);
  if (invoice.customer_phone) doc.text(`Phone: ${invoice.customer_phone}`, 40, 124);

  doc.moveTo(40, 145).lineTo(555, 145).stroke();

  // ── Table header ─────────────────────────────────────────────────────────
  const rowY = 152;
  doc.fontSize(8).font('Helvetica-Bold');
  doc.text('#',        C.num,    rowY);
  doc.text('Product',  C.name,   rowY);
  doc.text('Qty',      C.qty,    rowY);
  doc.text('Rate',     C.rate,   rowY);
  doc.text('Disc%',    C.disc,   rowY);
  doc.text('GST%',     C.gstPct, rowY);
  doc.text('GST Amt',  C.gstAmt, rowY);
  doc.text('Total',    C.total - 35, rowY);

  doc.moveTo(40, rowY + 14).lineTo(555, rowY + 14).stroke();

  // ── Table rows ───────────────────────────────────────────────────────────
  let y = rowY + 20;
  (invoice.items || []).forEach((item, i) => {
    doc.font('Helvetica').fontSize(8);
    const discPct  = parseFloat(item.discount_percent || 0);
    const gstPct   = parseFloat(item.gst_percent || 0);
    const gstAmt   = parseFloat(item.gst_amount || 0);
    const total    = parseFloat(item.total_price || 0);

    doc.text(String(i + 1),                         C.num,    y);
    doc.text(item.product_name || item.Product?.name || '', C.name, y, { width: 130, ellipsis: true });
    doc.text(String(item.quantity),                 C.qty,    y);
    doc.text(fmt(item.unit_price),                  C.rate,   y);
    doc.text(discPct > 0 ? `${discPct}%` : '—',    C.disc,   y);
    doc.text(gstPct  > 0 ? `${gstPct}%` : '—',     C.gstPct, y);
    doc.text(gstAmt  > 0 ? fmt(gstAmt)  : '—',     C.gstAmt, y);
    doc.text(fmt(total), C.total - 35, y);
    y += 16;

    // Batch / Expiry on a sub-row
    if (item.batch_number || item.expiry_date) {
      doc.fillColor('#666666').fontSize(7);
      const batchLine = [
        item.batch_number ? `Batch: ${item.batch_number}` : '',
        item.expiry_date  ? `Exp: ${item.expiry_date}`   : '',
      ].filter(Boolean).join('   ');
      doc.text(batchLine, C.name, y, { width: 200 });
      doc.fillColor('#000000').fontSize(8);
      y += 12;
    }
  });

  doc.moveTo(40, y + 4).lineTo(555, y + 4).stroke();

  // ── Totals ───────────────────────────────────────────────────────────────
  y += 14;
  const labelX = 380;
  const valX   = 490;

  doc.font('Helvetica').fontSize(9);

  doc.text('Subtotal:', labelX, y);
  doc.text(fmt(invoice.subtotal), valX, y);

  if (parseFloat(invoice.discount_amount) > 0) {
    y += 14;
    doc.text(`Discount (${fmt(invoice.discount_percent)}%):`, labelX, y);
    doc.text(`-${fmt(invoice.discount_amount)}`, valX, y);
  }

  if (parseFloat(invoice.tax_amount) > 0) {
    y += 14;
    doc.text('GST:', labelX, y);
    doc.text(`+${fmt(invoice.tax_amount)}`, valX, y);
  }

  y += 14;
  doc.moveTo(370, y).lineTo(555, y).stroke();
  y += 6;
  doc.font('Helvetica-Bold').fontSize(10);
  doc.text('Grand Total:', labelX, y);
  doc.text(fmt(invoice.grand_total), valX, y);

  // ── Payment info ─────────────────────────────────────────────────────────
  y += 24;
  doc.font('Helvetica').fontSize(9);
  doc.text(`Payment Method: ${invoice.payment_method?.toUpperCase() || 'CASH'}`, 40, y);
  doc.text(`Status: ${invoice.payment_status?.toUpperCase() || 'PAID'}`, 200, y);

  // ── Footer ───────────────────────────────────────────────────────────────
  doc.fontSize(8).text('Thank you for your purchase.', 40, 760, { align: 'center', width: 515 });

  doc.end();
}

module.exports = { generateInvoicePDF };
