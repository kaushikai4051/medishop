const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class StockReceipt extends Model {}

StockReceipt.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    purchase_order_id: { type: DataTypes.INTEGER },
    supplier_id: { type: DataTypes.INTEGER, allowNull: false },
    received_date: { type: DataTypes.DATEONLY, allowNull: false },
    invoice_number: { type: DataTypes.STRING(100) },
    notes: { type: DataTypes.TEXT },
    received_by: { type: DataTypes.INTEGER },
    shop_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'StockReceipt',
    tableName: 'stock_receipts',
    underscored: true,
    updatedAt: false,
  }
);

module.exports = StockReceipt;
