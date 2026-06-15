const { StockReceipt, StockReceiptItem, StockBatch, Supplier, Product, sequelize } = require('../models');

exports.list = async (req, res, next) => {
  try {
    const { from, to, supplier_id } = req.query;
    const where = { shop_id: req.user.shop_id };
    const { Op } = require('sequelize');
    if (supplier_id) where.supplier_id = supplier_id;
    if (from || to) {
      where.received_date = {};
      if (from) where.received_date[Op.gte] = from;
      if (to) where.received_date[Op.lte] = to;
    }
    const receipts = await StockReceipt.findAll({
      where,
      include: [{ model: Supplier, attributes: ['id', 'name'] }],
      order: [['created_at', 'DESC']],
      limit: 50,
    });
    res.json(receipts);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const shopId = req.user.shop_id;
    const { supplier_id, received_date, invoice_number, notes, items } = req.body;

    // Scope supplier lookup to the shop
    const suppId = supplier_id
      || (await Supplier.findOne({ where: { shop_id: shopId } }))?.id;

    if (!suppId) {
      await t.rollback();
      return res.status(400).json({ message: 'No supplier found for this shop' });
    }

    const receipt = await StockReceipt.create(
      { supplier_id: suppId, received_date, invoice_number, notes, received_by: req.user.id, shop_id: shopId },
      { transaction: t }
    );

    for (const item of items) {
      const { product_id, batch_number, expiry_date, manufacture_date, quantity_received, cost_price } = item;
      const batch = await StockBatch.create(
        { product_id, batch_number, expiry_date, manufacture_date, quantity_received, quantity_remaining: quantity_received, cost_price, shop_id: shopId },
        { transaction: t }
      );
      await StockReceiptItem.create(
        { stock_receipt_id: receipt.id, product_id, stock_batch_id: batch.id, quantity_received, cost_price },
        { transaction: t }
      );
    }

    await t.commit();
    res.status(201).json({ message: 'Stock received', receipt_id: receipt.id });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const receipt = await StockReceipt.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [
        { model: Supplier },
        {
          model: StockReceiptItem,
          as: 'items',
          include: [{ model: Product, attributes: ['id', 'name'] }],
        },
      ],
    });
    if (!receipt) return res.status(404).json({ message: 'Receipt not found' });
    res.json(receipt);
  } catch (err) {
    next(err);
  }
};
