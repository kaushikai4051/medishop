const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class StockBatch extends Model {}

StockBatch.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    batch_number: { type: DataTypes.STRING(100), allowNull: false },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: false },
    manufacture_date: { type: DataTypes.DATEONLY },
    quantity_received: { type: DataTypes.INTEGER, allowNull: false },
    quantity_remaining: { type: DataTypes.INTEGER, allowNull: false },
    cost_price: { type: DataTypes.DECIMAL(10, 2) },
    purchase_order_id: { type: DataTypes.INTEGER },
    shop_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'StockBatch',
    tableName: 'stock_batches',
    underscored: true,
  }
);

module.exports = StockBatch;
