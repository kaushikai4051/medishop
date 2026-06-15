const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class Product extends Model {}

Product.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    category_id: { type: DataTypes.INTEGER, allowNull: false },
    supplier_id: { type: DataTypes.INTEGER },
    name: { type: DataTypes.STRING(200), allowNull: false },
    generic_name: { type: DataTypes.STRING(200) },
    sku: { type: DataTypes.STRING(100), unique: true },
    unit: { type: DataTypes.STRING(30), defaultValue: 'piece' },
    pack_size: { type: DataTypes.INTEGER, defaultValue: 1 },
    hsn_code: { type: DataTypes.STRING(20) },
    gst_percent: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
    reorder_level: { type: DataTypes.INTEGER, defaultValue: 10 },
    reorder_quantity: { type: DataTypes.INTEGER, defaultValue: 50 },
    sale_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    shop_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Product',
    tableName: 'products',
    underscored: true,
  }
);

module.exports = Product;
