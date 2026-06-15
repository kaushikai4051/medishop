const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/database');

class CompanySubscription extends Model {}

CompanySubscription.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    shop_id: { type: DataTypes.INTEGER, allowNull: false },
    plan_id: { type: DataTypes.INTEGER, allowNull: false },
    status: {
      type: DataTypes.ENUM('trial', 'active', 'expired', 'suspended', 'cancelled'),
      allowNull: false,
      defaultValue: 'trial',
    },
    starts_at: { type: DataTypes.DATEONLY, allowNull: false },
    expires_at: { type: DataTypes.DATEONLY, allowNull: false },
    amount_paid: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.00 },
    payment_reference: { type: DataTypes.STRING(100), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: false },
  },
  {
    sequelize,
    modelName: 'CompanySubscription',
    tableName: 'company_subscriptions',
    underscored: true,
  }
);

module.exports = CompanySubscription;
