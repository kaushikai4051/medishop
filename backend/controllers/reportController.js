const { Op, fn, col } = require('sequelize');
const { Product, StockBatch, Invoice, InvoiceItem, Category, Setting, sequelize } = require('../models');
const { today, addDays } = require('../utils/dateHelpers');

exports.dashboard = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const setting = await Setting.findOne({ where: { key: 'near_expiry_days', shop_id: shopId } });
    const nearExpiryDays = parseInt(setting?.value) || 90;
    const threshold = addDays(nearExpiryDays);

    const [totalProducts, lowStockData, nearExpiryCount, todaySales] = await Promise.all([
      Product.count({ where: { is_active: true, shop_id: shopId } }),

      sequelize.query(
        `SELECT COUNT(*) as cnt FROM products p
         WHERE p.is_active = 1 AND p.shop_id = :shopId
         AND (SELECT COALESCE(SUM(sb.quantity_remaining),0) FROM stock_batches sb WHERE sb.product_id = p.id) <= p.reorder_level`,
        { replacements: { shopId }, type: sequelize.QueryTypes.SELECT }
      ),

      StockBatch.count({
        where: {
          shop_id: shopId,
          quantity_remaining: { [Op.gt]: 0 },
          expiry_date: { [Op.lte]: threshold, [Op.gte]: today() },
        },
      }),

      Invoice.findAll({
        where: { sale_date: today(), is_cancelled: false, shop_id: shopId },
        attributes: [[fn('SUM', col('grand_total')), 'total'], [fn('COUNT', col('id')), 'count']],
        raw: true,
      }),
    ]);

    const lowStockCount = parseInt(lowStockData[0]?.cnt) || 0;
    const todayTotal = parseFloat(todaySales[0]?.total) || 0;
    const todayCount = parseInt(todaySales[0]?.count) || 0;

    const recentInvoices = await Invoice.findAll({
      where: { is_cancelled: false, shop_id: shopId },
      order: [['created_at', 'DESC']],
      limit: 5,
      attributes: ['id', 'invoice_number', 'customer_name', 'grand_total', 'sale_date'],
    });

    const nearExpiryItems = await StockBatch.findAll({
      where: {
        shop_id: shopId,
        quantity_remaining: { [Op.gt]: 0 },
        expiry_date: { [Op.lte]: threshold, [Op.gte]: today() },
      },
      include: [{ model: Product, attributes: ['id', 'name'] }],
      order: [['expiry_date', 'ASC']],
      limit: 5,
    });

    res.json({ totalProducts, lowStockCount, nearExpiryCount, todayTotal, todayCount, recentInvoices, nearExpiryItems });
  } catch (err) {
    next(err);
  }
};

exports.sales = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const { period = 'daily', from, to } = req.query;
    const dateFrom = from || addDays(-30);
    const dateTo = to || today();

    const groupBy = period === 'monthly' ? 'DATE_FORMAT(sale_date, "%Y-%m")' : 'sale_date';

    const results = await sequelize.query(
      `SELECT ${groupBy} as period,
              COUNT(id) as count,
              SUM(grand_total) as total
       FROM invoices
       WHERE is_cancelled = 0
         AND shop_id = :shopId
         AND sale_date BETWEEN :from AND :to
       GROUP BY ${groupBy}
       ORDER BY period ASC`,
      {
        replacements: { shopId, from: dateFrom, to: dateTo },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    res.json({ period, from: dateFrom, to: dateTo, data: results });
  } catch (err) {
    next(err);
  }
};

exports.expiry = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const setting = await Setting.findOne({ where: { key: 'near_expiry_days', shop_id: shopId } });
    const days = parseInt(req.query.days) || parseInt(setting?.value) || 90;
    const threshold = addDays(days);

    const [nearExpiry, expired] = await Promise.all([
      StockBatch.findAll({
        where: {
          shop_id: shopId,
          quantity_remaining: { [Op.gt]: 0 },
          expiry_date: { [Op.lte]: threshold, [Op.gte]: today() },
        },
        include: [{ model: Product, include: [{ model: Category, attributes: ['id', 'name'] }] }],
        order: [['expiry_date', 'ASC']],
      }),
      StockBatch.findAll({
        where: {
          shop_id: shopId,
          quantity_remaining: { [Op.gt]: 0 },
          expiry_date: { [Op.lt]: today() },
        },
        include: [{ model: Product, include: [{ model: Category, attributes: ['id', 'name'] }] }],
        order: [['expiry_date', 'ASC']],
      }),
    ]);

    res.json({ days, nearExpiry, expired });
  } catch (err) {
    next(err);
  }
};

exports.lowStock = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const results = await sequelize.query(
      `SELECT p.id, p.name, p.sku, p.reorder_level, p.reorder_quantity, p.unit,
              c.name as category_name,
              COALESCE(SUM(sb.quantity_remaining), 0) as total_stock
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN stock_batches sb ON sb.product_id = p.id
       WHERE p.is_active = 1 AND p.shop_id = :shopId
       GROUP BY p.id, p.name, p.sku, p.reorder_level, p.reorder_quantity, p.unit, c.name
       HAVING total_stock <= p.reorder_level
       ORDER BY total_stock ASC`,
      { replacements: { shopId }, type: sequelize.QueryTypes.SELECT }
    );

    res.json(results);
  } catch (err) {
    next(err);
  }
};

exports.stockValuation = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const results = await sequelize.query(
      `SELECT p.id, p.name, p.sku, p.unit,
              c.name as category_name,
              COUNT(sb.id) as batch_count,
              COALESCE(SUM(sb.quantity_remaining), 0) as total_stock,
              COALESCE(SUM(sb.quantity_remaining * sb.cost_price), 0) as total_value
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN stock_batches sb ON sb.product_id = p.id AND sb.quantity_remaining > 0
       WHERE p.is_active = 1 AND p.shop_id = :shopId
       GROUP BY p.id, p.name, p.sku, p.unit, c.name
       ORDER BY total_value DESC`,
      { replacements: { shopId }, type: sequelize.QueryTypes.SELECT }
    );

    const grandTotal = results.reduce((sum, r) => sum + parseFloat(r.total_value), 0);
    res.json({ grandTotal: parseFloat(grandTotal.toFixed(2)), products: results });
  } catch (err) {
    next(err);
  }
};
