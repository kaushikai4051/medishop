const { Op } = require('sequelize');
const {
  PurchaseOrder, PurchaseOrderItem, Supplier, Product,
  StockBatch, StockReceipt, StockReceiptItem, sequelize,
} = require('../models');
const { generatePONumber } = require('../services/poNumberService');

exports.list = async (req, res, next) => {
  try {
    const { supplier_id, status, from, to, page = 1, limit = 20 } = req.query;
    const where = { shop_id: req.user.shop_id };
    if (supplier_id) where.supplier_id = supplier_id;
    if (status) where.status = status;
    if (from || to) {
      where.order_date = {};
      if (from) where.order_date[Op.gte] = from;
      if (to) where.order_date[Op.lte] = to;
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const { count, rows } = await PurchaseOrder.findAndCountAll({
      where,
      include: [{ model: Supplier, attributes: ['id', 'name'] }],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset,
    });

    res.json({ total: count, page: parseInt(page), data: rows });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [
        { model: Supplier },
        {
          model: PurchaseOrderItem,
          as: 'items',
          include: [{ model: Product, attributes: ['id', 'name', 'unit'] }],
        },
      ],
    });
    if (!po) return res.status(404).json({ message: 'Purchase order not found' });
    res.json(po);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const shopId = req.user.shop_id;
    const { supplier_id, order_date, expected_delivery_date, notes, items } = req.body;
    const order_number = await generatePONumber(t);

    const po = await PurchaseOrder.create(
      { supplier_id, order_number, order_date, expected_delivery_date, notes, created_by: req.user.id, shop_id: shopId },
      { transaction: t }
    );

    if (items && items.length > 0) {
      const poItems = items.map((item) => ({
        purchase_order_id: po.id,
        product_id: item.product_id,
        quantity_ordered: item.quantity_ordered,
        unit_cost: item.unit_cost,
      }));
      await PurchaseOrderItem.bulkCreate(poItems, { transaction: t });
    }

    await t.commit();
    res.status(201).json(await PurchaseOrder.findByPk(po.id, {
      include: [{ model: PurchaseOrderItem, as: 'items' }],
    }));
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!po) return res.status(404).json({ message: 'Purchase order not found' });
    if (po.status === 'cancelled') {
      return res.status(400).json({ message: 'Cannot update a cancelled order' });
    }
    const { status, notes, expected_delivery_date } = req.body;
    await po.update({ status, notes, expected_delivery_date });
    res.json(po);
  } catch (err) {
    next(err);
  }
};

exports.receiveStock = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const shopId = req.user.shop_id;
    const po = await PurchaseOrder.findOne({
      where: { id: req.params.id, shop_id: shopId },
      transaction: t,
    });
    if (!po) { await t.rollback(); return res.status(404).json({ message: 'PO not found' }); }
    if (po.status === 'cancelled') { await t.rollback(); return res.status(400).json({ message: 'Cannot receive a cancelled order' }); }

    const { received_date, invoice_number, notes, items } = req.body;

    const receipt = await StockReceipt.create(
      { purchase_order_id: po.id, supplier_id: po.supplier_id, received_date, invoice_number, notes, received_by: req.user.id, shop_id: shopId },
      { transaction: t }
    );

    let allReceived = true;
    let anyReceived = false;

    for (const item of items) {
      const { product_id, batch_number, expiry_date, manufacture_date, quantity_received, cost_price } = item;

      const batch = await StockBatch.create(
        { product_id, batch_number, expiry_date, manufacture_date, quantity_received, quantity_remaining: quantity_received, cost_price, purchase_order_id: po.id, shop_id: shopId },
        { transaction: t }
      );

      await StockReceiptItem.create(
        { stock_receipt_id: receipt.id, product_id, stock_batch_id: batch.id, quantity_received, cost_price },
        { transaction: t }
      );

      const poItem = await PurchaseOrderItem.findOne({
        where: { purchase_order_id: po.id, product_id },
        transaction: t,
      });
      if (poItem) {
        const newReceived = poItem.quantity_received + quantity_received;
        await poItem.update({ quantity_received: newReceived }, { transaction: t });
        if (newReceived < poItem.quantity_ordered) allReceived = false;
        anyReceived = true;
      }
    }

    await po.update(
      { status: allReceived && anyReceived ? 'received' : 'partial' },
      { transaction: t }
    );

    await t.commit();
    res.json({ message: 'Stock received', receipt_id: receipt.id });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.cancel = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!po) return res.status(404).json({ message: 'PO not found' });
    if (po.status !== 'draft') {
      return res.status(400).json({ message: 'Only draft orders can be cancelled' });
    }
    await po.update({ status: 'cancelled' });
    res.json({ message: 'Purchase order cancelled' });
  } catch (err) {
    next(err);
  }
};
