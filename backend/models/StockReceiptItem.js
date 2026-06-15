const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class StockReceiptItem extends Model {}

StockReceiptItem.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    stock_receipt_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    stock_batch_id: { type: DataTypes.INTEGER },
    quantity_received: { type: DataTypes.INTEGER, allowNull: false },
    cost_price: { type: DataTypes.DECIMAL(10, 2) },
  },
  {
    sequelize,
    modelName: 'StockReceiptItem',
    tableName: 'stock_receipt_items',
    underscored: true,
    timestamps: false,
  }
);

module.exports = StockReceiptItem;
