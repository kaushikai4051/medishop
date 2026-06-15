const { Op } = require('sequelize');
const { Invoice, InvoiceItem, Product, StockBatch, Category, Setting, sequelize } = require('../models');
const { fefoAllocate } = require('../services/fefoService');
const { generateInvoiceNumber } = require('../services/invoiceNumberService');
const { generateInvoicePDF } = require('../services/pdfService');
const { today } = require('../utils/dateHelpers');

exports.list = async (req, res, next) => {
  try {
    const { from, to, page = 1, limit = 20, search, payment_method, payment_status } = req.query;
    const where = { shop_id: req.user.shop_id };

    if (from || to) {
      where.sale_date = {};
      if (from) where.sale_date[Op.gte] = from;
      if (to) where.sale_date[Op.lte] = to;
    }
    if (search) where.invoice_number = { [Op.like]: `%${search}%` };
    if (payment_method) where.payment_method = payment_method;
    if (payment_status) where.payment_status = payment_status;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const { count, rows } = await Invoice.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset,
    });

    res.json({ total: count, page: parseInt(page), limit: parseInt(limit), data: rows });
  } catch (err) {
    next(err);
  }
};

exports.todaySummary = async (req, res, next) => {
  try {
    const invoices = await Invoice.findAll({
      where: { sale_date: today(), is_cancelled: false, shop_id: req.user.shop_id },
      attributes: ['id', 'invoice_number', 'grand_total', 'payment_method', 'created_at'],
      order: [['created_at', 'DESC']],
    });

    const total = invoices.reduce((sum, i) => sum + parseFloat(i.grand_total), 0);
    res.json({ count: invoices.length, total, invoices });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [{
        model: InvoiceItem,
        as: 'items',
        include: [{ model: Product, attributes: ['id', 'name'] }],
      }],
    });
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json(invoice);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const shopId = req.user.shop_id;
    const {
      customer_name, customer_phone, customer_address,
      payment_method, discount_percent, notes, items,
    } = req.body;

    if (!items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ message: 'Invoice must have at least one item' });
    }

    // Validate all products belong to this shop and collect GST rates
    const productMap = {};
    for (const item of items) {
      const product = await Product.findOne({ where: { id: item.product_id, shop_id: shopId } });
      if (!product) {
        await t.rollback();
        return res.status(400).json({ message: `Product ${item.product_id} not found in your shop` });
      }
      productMap[item.product_id] = product;
    }

    // FEFO allocate for each item
    const allocations = [];
    for (const item of items) {
      const alloc = await fefoAllocate(item.product_id, item.quantity, t);
      allocations.push({ item, alloc, gst_percent: parseFloat(productMap[item.product_id].gst_percent) || 0 });
    }

    let subtotal = 0;
    let totalGst = 0;
    const invoiceItemsData = [];

    for (const { item, alloc, gst_percent: gstPct } of allocations) {
      const itemDiscount = parseFloat(item.discount_percent) || 0;
      const unitPrice = parseFloat(item.unit_price);

      for (const a of alloc) {
        const afterDiscount = a.quantity_allocated * unitPrice * (1 - itemDiscount / 100);
        const gstAmount = parseFloat((afterDiscount * gstPct / 100).toFixed(2));
        const lineTotal = parseFloat((afterDiscount + gstAmount).toFixed(2));
        subtotal += afterDiscount;
        totalGst += gstAmount;
        invoiceItemsData.push({
          product_id: item.product_id,
          stock_batch_id: a.stock_batch_id,
          batch_number: a.batch_number,
          expiry_date: a.expiry_date,
          quantity: a.quantity_allocated,
          unit_price: unitPrice,
          discount_percent: itemDiscount,
          gst_percent: gstPct,
          gst_amount: gstAmount,
          total_price: lineTotal,
        });
      }
    }

    const discPct = parseFloat(discount_percent) || 0;
    const discount_amount = parseFloat((subtotal * discPct / 100).toFixed(2));
    const tax_amount = parseFloat(totalGst.toFixed(2));
    const grand_total = parseFloat((subtotal - discount_amount + tax_amount).toFixed(2));

    const invoice_number = await generateInvoiceNumber(t);

    const invoice = await Invoice.create(
      {
        invoice_number, customer_name, customer_phone, customer_address,
        sale_date: today(),
        subtotal: parseFloat(subtotal.toFixed(2)),
        discount_percent: discPct,
        discount_amount,
        tax_amount,
        grand_total,
        payment_method: payment_method || 'cash',
        payment_status: 'paid',
        notes,
        created_by: req.user.id,
        shop_id: shopId,
      },
      { transaction: t }
    );

    for (const itemData of invoiceItemsData) {
      await InvoiceItem.create({ invoice_id: invoice.id, ...itemData }, { transaction: t });
    }

    for (const { alloc } of allocations) {
      for (const a of alloc) {
        await StockBatch.decrement('quantity_remaining', {
          by: a.quantity_allocated,
          where: { id: a.stock_batch_id },
          transaction: t,
        });
      }
    }

    await t.commit();

    const created = await Invoice.findByPk(invoice.id, {
      include: [{ model: InvoiceItem, as: 'items', include: [{ model: Product, attributes: ['id', 'name'] }] }],
    });
    res.status(201).json(created);
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.getPDF = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [{ model: InvoiceItem, as: 'items', include: [{ model: Product, attributes: ['id', 'name'] }] }],
    });
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });

    const settings = await Setting.findAll({
      where: { key: { [Op.in]: ['shop_name', 'shop_address', 'shop_phone'] }, shop_id: req.user.shop_id },
    });
    const shopInfo = {};
    settings.forEach((s) => (shopInfo[s.key] = s.value));

    const isDuplicate = req.query.duplicate === 'true';

    const invoiceData = invoice.toJSON();
    invoiceData.items = invoiceData.items.map((item) => ({
      ...item,
      product_name: item.Product?.name || '',
    }));

    generateInvoicePDF(invoiceData, shopInfo, res, isDuplicate);
  } catch (err) {
    next(err);
  }
};

exports.cancel = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const invoice = await Invoice.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [{ model: InvoiceItem, as: 'items' }],
      transaction: t,
    });
    if (!invoice) { await t.rollback(); return res.status(404).json({ message: 'Invoice not found' }); }
    if (invoice.is_cancelled) { await t.rollback(); return res.status(400).json({ message: 'Invoice already cancelled' }); }

    for (const item of invoice.items) {
      if (item.stock_batch_id) {
        await StockBatch.increment('quantity_remaining', {
          by: item.quantity,
          where: { id: item.stock_batch_id },
          transaction: t,
        });
      }
    }

    await invoice.update({ is_cancelled: true }, { transaction: t });
    await t.commit();
    res.json({ message: 'Invoice cancelled and stock restored' });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};
