const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class Invoice extends Model {}

Invoice.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    invoice_number: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    customer_name: { type: DataTypes.STRING(200), defaultValue: 'Walk-in Customer' },
    customer_phone: { type: DataTypes.STRING(20) },
    customer_address: { type: DataTypes.TEXT },
    sale_date: { type: DataTypes.DATEONLY, allowNull: false },
    subtotal: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
    discount_percent: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
    discount_amount: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
    tax_amount: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
    grand_total: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
    payment_method: {
      type: DataTypes.ENUM('cash', 'card', 'upi', 'credit'),
      defaultValue: 'cash',
    },
    payment_status: {
      type: DataTypes.ENUM('paid', 'pending', 'partial'),
      defaultValue: 'paid',
    },
    is_cancelled: { type: DataTypes.BOOLEAN, defaultValue: false },
    notes: { type: DataTypes.TEXT },
    created_by: { type: DataTypes.INTEGER },
    shop_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Invoice',
    tableName: 'invoices',
    underscored: true,
  }
);

module.exports = Invoice;
