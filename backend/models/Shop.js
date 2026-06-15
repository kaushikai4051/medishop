const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class Shop extends Model {}

Shop.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    address: { type: DataTypes.STRING(255) },
    phone: { type: DataTypes.STRING(20) },
    email: { type: DataTypes.STRING(150), allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    subscription_status: {
      type: DataTypes.ENUM('trial', 'active', 'expired', 'suspended', 'cancelled'),
      allowNull: false,
      defaultValue: 'trial',
    },
    subscription_expires_at: { type: DataTypes.DATEONLY, allowNull: true },
    max_staff_users: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 2 },
    max_products: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 50 },
  },
  {
    sequelize,
    modelName: 'Shop',
    tableName: 'shops',
    underscored: true,
  }
);

module.exports = Shop;
