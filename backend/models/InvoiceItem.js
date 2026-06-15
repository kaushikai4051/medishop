const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class InvoiceItem extends Model {}

InvoiceItem.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    invoice_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    stock_batch_id: { type: DataTypes.INTEGER },
    batch_number: { type: DataTypes.STRING(100) },
    expiry_date: { type: DataTypes.DATEONLY },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    unit_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    discount_percent: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
    gst_percent: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
    gst_amount: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
    total_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  },
  {
    sequelize,
    modelName: 'InvoiceItem',
    tableName: 'invoice_items',
    underscored: true,
    timestamps: false,
  }
);

module.exports = InvoiceItem;
