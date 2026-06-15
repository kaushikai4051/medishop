const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class PurchaseOrderItem extends Model {}

PurchaseOrderItem.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    purchase_order_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    quantity_ordered: { type: DataTypes.INTEGER, allowNull: false },
    quantity_received: { type: DataTypes.INTEGER, defaultValue: 0 },
    unit_cost: { type: DataTypes.DECIMAL(10, 2) },
  },
  {
    sequelize,
    modelName: 'PurchaseOrderItem',
    tableName: 'purchase_order_items',
    underscored: true,
    timestamps: false,
  }
);

module.exports = PurchaseOrderItem;
