const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class SubscriptionPlan extends Model {}

SubscriptionPlan.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    duration_months: { type: DataTypes.TINYINT, allowNull: false },
    duration_days: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    price: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.00 },
    max_staff_users: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 5 },
    max_products: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 500 },
    features: { type: DataTypes.JSON, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    sequelize,
    modelName: 'SubscriptionPlan',
    tableName: 'subscription_plans',
    underscored: true,
  }
);

module.exports = SubscriptionPlan;
