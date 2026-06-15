const { Op, fn, col } = require('sequelize');
const { Product, Category, Supplier, StockBatch, Setting, Shop, sequelize } = require('../models');
const { today, addDays } = require('../utils/dateHelpers');

exports.list = async (req, res, next) => {
  try {
    const { category_id, search, active = 'true', page = 1, limit = 50 } = req.query;
    const where = { shop_id: req.user.shop_id };
    if (category_id) where.category_id = category_id;
    if (active !== 'all') where.is_active = active === 'true';
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { generic_name: { [Op.like]: `%${search}%` } },
        { sku: { [Op.like]: `%${search}%` } },
      ];
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const { count, rows } = await Product.findAndCountAll({
      where,
      include: [
        { model: Category, attributes: ['id', 'name', 'slug'] },
        { model: Supplier, attributes: ['id', 'name'] },
      ],
      order: [['name', 'ASC']],
      limit: parseInt(limit),
      offset,
    });

    const productIds = rows.map((p) => p.id);
    const stockMap = {};
    if (productIds.length > 0) {
      const stocks = await StockBatch.findAll({
        where: { product_id: { [Op.in]: productIds } },
        attributes: ['product_id', [fn('SUM', col('quantity_remaining')), 'total_stock']],
        group: ['product_id'],
        raw: true,
      });
      stocks.forEach((s) => (stockMap[s.product_id] = parseInt(s.total_stock) || 0));
    }

    const data = rows.map((p) => ({ ...p.toJSON(), total_stock: stockMap[p.id] || 0 }));
    res.json({ total: count, page: parseInt(page), limit: parseInt(limit), data });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [
        { model: Category, attributes: ['id', 'name', 'slug'] },
        { model: Supplier, attributes: ['id', 'name'] },
      ],
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const stockResult = await StockBatch.findAll({
      where: { product_id: product.id },
      attributes: [[fn('SUM', col('quantity_remaining')), 'total_stock']],
      raw: true,
    });
    const total_stock = parseInt(stockResult[0]?.total_stock) || 0;

    res.json({ ...product.toJSON(), total_stock });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    // Enforce plan product limit
    const [shop, currentProductCount] = await Promise.all([
      Shop.findByPk(req.user.shop_id, { attributes: ['max_products'] }),
      Product.count({ where: { shop_id: req.user.shop_id, is_active: true } }),
    ]);
    if (shop && currentProductCount >= shop.max_products) {
      return res.status(403).json({
        message: `Your plan allows a maximum of ${shop.max_products} products. Please upgrade your subscription.`,
        code: 'PRODUCT_LIMIT_REACHED',
      });
    }

    if (!req.body.sku) {
      const prefix = (req.body.name || 'PRD').slice(0, 3).toUpperCase();
      req.body.sku = `${prefix}-${Date.now()}`;
    }
    const product = await Product.create({ ...req.body, shop_id: req.user.shop_id });
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    await product.update(req.body);
    res.json(product);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    await product.update({ is_active: false });
    res.json({ message: 'Product deactivated' });
  } catch (err) {
    next(err);
  }
};

exports.getBatches = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const batches = await StockBatch.findAll({
      where: { product_id: product.id },
      order: [['expiry_date', 'ASC']],
    });
    res.json(batches);
  } catch (err) {
    next(err);
  }
};

exports.lowStock = async (req, res, next) => {
  try {
    const products = await Product.findAll({
      where: { is_active: true, shop_id: req.user.shop_id },
      include: [{ model: Category, attributes: ['id', 'name'] }],
    });

    const productIds = products.map((p) => p.id);
    const stockMap = {};
    if (productIds.length > 0) {
      const stocks = await StockBatch.findAll({
        where: { product_id: { [Op.in]: productIds } },
        attributes: ['product_id', [fn('SUM', col('quantity_remaining')), 'total_stock']],
        group: ['product_id'],
        raw: true,
      });
      stocks.forEach((s) => (stockMap[s.product_id] = parseInt(s.total_stock) || 0));
    }

    const lowStock = products
      .filter((p) => (stockMap[p.id] || 0) <= p.reorder_level)
      .map((p) => ({ ...p.toJSON(), total_stock: stockMap[p.id] || 0 }));

    res.json(lowStock);
  } catch (err) {
    next(err);
  }
};

exports.nearExpiry = async (req, res, next) => {
  try {
    const setting = await Setting.findOne({
      where: { key: 'near_expiry_days', shop_id: req.user.shop_id },
    });
    const days = parseInt(setting?.value) || 90;
    const threshold = addDays(days);

    const batches = await StockBatch.findAll({
      where: {
        shop_id: req.user.shop_id,
        quantity_remaining: { [Op.gt]: 0 },
        expiry_date: { [Op.lte]: threshold, [Op.gte]: today() },
      },
      include: [{ model: Product, include: [{ model: Category, attributes: ['id', 'name'] }] }],
      order: [['expiry_date', 'ASC']],
    });

    res.json(batches);
  } catch (err) {
    next(err);
  }
};

exports.expired = async (req, res, next) => {
  try {
    const batches = await StockBatch.findAll({
      where: {
        shop_id: req.user.shop_id,
        quantity_remaining: { [Op.gt]: 0 },
        expiry_date: { [Op.lt]: today() },
      },
      include: [{ model: Product, include: [{ model: Category, attributes: ['id', 'name'] }] }],
      order: [['expiry_date', 'ASC']],
    });
    res.json(batches);
  } catch (err) {
    next(err);
  }
};
