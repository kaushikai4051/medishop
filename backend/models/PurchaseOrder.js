const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class PurchaseOrder extends Model {}

PurchaseOrder.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    supplier_id: { type: DataTypes.INTEGER, allowNull: false },
    order_number: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    status: {
      type: DataTypes.ENUM('draft', 'sent', 'received', 'partial', 'cancelled'),
      defaultValue: 'draft',
    },
    order_date: { type: DataTypes.DATEONLY, allowNull: false },
    expected_delivery_date: { type: DataTypes.DATEONLY },
    notes: { type: DataTypes.TEXT },
    created_by: { type: DataTypes.INTEGER },
    shop_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PurchaseOrder',
    tableName: 'purchase_orders',
    underscored: true,
  }
);

module.exports = PurchaseOrder;
