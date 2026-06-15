const sequelize = require('../config/database');

const Shop = require('./Shop');
const User = require('./User');
const Category = require('./Category');
const Supplier = require('./Supplier');
const Product = require('./Product');
const StockBatch = require('./StockBatch');
const PurchaseOrder = require('./PurchaseOrder');
const PurchaseOrderItem = require('./PurchaseOrderItem');
const StockReceipt = require('./StockReceipt');
const StockReceiptItem = require('./StockReceiptItem');
const Invoice = require('./Invoice');
const InvoiceItem = require('./InvoiceItem');
const Setting = require('./Setting');
const SubscriptionPlan = require('./SubscriptionPlan');
const CompanySubscription = require('./CompanySubscription');

// Category associations
Category.hasMany(Product, { foreignKey: 'category_id' });
Product.belongsTo(Category, { foreignKey: 'category_id' });

// Supplier associations
Supplier.hasMany(Product, { foreignKey: 'supplier_id' });
Product.belongsTo(Supplier, { foreignKey: 'supplier_id' });

Supplier.hasMany(PurchaseOrder, { foreignKey: 'supplier_id' });
PurchaseOrder.belongsTo(Supplier, { foreignKey: 'supplier_id' });

Supplier.hasMany(StockReceipt, { foreignKey: 'supplier_id' });
StockReceipt.belongsTo(Supplier, { foreignKey: 'supplier_id' });

// Product associations
Product.hasMany(StockBatch, { foreignKey: 'product_id' });
StockBatch.belongsTo(Product, { foreignKey: 'product_id' });

Product.hasMany(PurchaseOrderItem, { foreignKey: 'product_id' });
PurchaseOrderItem.belongsTo(Product, { foreignKey: 'product_id' });

Product.hasMany(StockReceiptItem, { foreignKey: 'product_id' });
StockReceiptItem.belongsTo(Product, { foreignKey: 'product_id' });

Product.hasMany(InvoiceItem, { foreignKey: 'product_id' });
InvoiceItem.belongsTo(Product, { foreignKey: 'product_id' });

// PurchaseOrder associations
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: 'purchase_order_id', as: 'items' });
PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: 'purchase_order_id' });

PurchaseOrder.hasMany(StockBatch, { foreignKey: 'purchase_order_id' });
StockBatch.belongsTo(PurchaseOrder, { foreignKey: 'purchase_order_id' });

PurchaseOrder.hasMany(StockReceipt, { foreignKey: 'purchase_order_id' });
StockReceipt.belongsTo(PurchaseOrder, { foreignKey: 'purchase_order_id' });

// StockReceipt associations
StockReceipt.hasMany(StockReceiptItem, { foreignKey: 'stock_receipt_id', as: 'items' });
StockReceiptItem.belongsTo(StockReceipt, { foreignKey: 'stock_receipt_id' });

StockBatch.hasMany(StockReceiptItem, { foreignKey: 'stock_batch_id' });
StockReceiptItem.belongsTo(StockBatch, { foreignKey: 'stock_batch_id' });

// Invoice associations
Invoice.hasMany(InvoiceItem, { foreignKey: 'invoice_id', as: 'items' });
InvoiceItem.belongsTo(Invoice, { foreignKey: 'invoice_id' });

StockBatch.hasMany(InvoiceItem, { foreignKey: 'stock_batch_id' });
InvoiceItem.belongsTo(StockBatch, { foreignKey: 'stock_batch_id' });

// Shop associations
Shop.hasMany(User, { foreignKey: 'shop_id', as: 'users' });
User.belongsTo(Shop, { foreignKey: 'shop_id', as: 'shop' });

Shop.hasMany(Supplier, { foreignKey: 'shop_id' });
Supplier.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(Product, { foreignKey: 'shop_id' });
Product.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(StockBatch, { foreignKey: 'shop_id' });
StockBatch.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(PurchaseOrder, { foreignKey: 'shop_id' });
PurchaseOrder.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(StockReceipt, { foreignKey: 'shop_id' });
StockReceipt.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(Invoice, { foreignKey: 'shop_id' });
Invoice.belongsTo(Shop, { foreignKey: 'shop_id' });

Shop.hasMany(Setting, { foreignKey: 'shop_id' });
Setting.belongsTo(Shop, { foreignKey: 'shop_id' });

// User associations
User.hasMany(Invoice, { foreignKey: 'created_by' });
Invoice.belongsTo(User, { foreignKey: 'created_by', as: 'createdBy' });

User.hasMany(PurchaseOrder, { foreignKey: 'created_by' });
PurchaseOrder.belongsTo(User, { foreignKey: 'created_by', as: 'createdBy' });

// SuperAdmin associations
Shop.hasMany(CompanySubscription, { foreignKey: 'shop_id', as: 'subscriptions' });
CompanySubscription.belongsTo(Shop, { foreignKey: 'shop_id' });

SubscriptionPlan.hasMany(CompanySubscription, { foreignKey: 'plan_id' });
CompanySubscription.belongsTo(SubscriptionPlan, { foreignKey: 'plan_id', as: 'plan' });

User.hasMany(CompanySubscription, { foreignKey: 'created_by' });
CompanySubscription.belongsTo(User, { foreignKey: 'created_by', as: 'createdBy' });

module.exports = {
  sequelize,
  Shop,
  User,
  Category,
  Supplier,
  Product,
  StockBatch,
  PurchaseOrder,
  PurchaseOrderItem,
  StockReceipt,
  StockReceiptItem,
  Invoice,
  InvoiceItem,
  Setting,
  SubscriptionPlan,
  CompanySubscription,
};
