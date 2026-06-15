const { Supplier, PurchaseOrder } = require('../models');
const { Op } = require('sequelize');

exports.list = async (req, res, next) => {
  try {
    const { search, active } = req.query;
    const where = { shop_id: req.user.shop_id };
    if (search) where.name = { [Op.like]: `%${search}%` };
    if (active !== undefined) where.is_active = active === 'true';

    const suppliers = await Supplier.findAll({ where, order: [['name', 'ASC']] });
    res.json(suppliers);
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    res.json(supplier);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const supplier = await Supplier.create({ ...req.body, shop_id: req.user.shop_id });
    res.status(201).json(supplier);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    await supplier.update(req.body);
    res.json(supplier);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    await supplier.update({ is_active: false });
    res.json({ message: 'Supplier deactivated' });
  } catch (err) {
    next(err);
  }
};

exports.toggle = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    await supplier.update({ is_active: !supplier.is_active });
    const action = supplier.is_active ? 'activated' : 'deactivated';
    res.json({ message: `Supplier ${action}`, supplier });
  } catch (err) {
    next(err);
  }
};
