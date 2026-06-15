'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('subscription_plans', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(100), allowNull: false },
      code: { type: Sequelize.STRING(30), allowNull: false, unique: true },
      duration_months: { type: Sequelize.TINYINT, allowNull: false },
      duration_days: { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 0 },
      price: { type: Sequelize.DECIMAL(10, 2), allowNull: false, defaultValue: 0.00 },
      max_staff_users: { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 5 },
      max_products: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 500 },
      features: { type: Sequelize.JSON, allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.bulkInsert('subscription_plans', [
      { name: 'Trial', code: 'trial', duration_months: 0, duration_days: 14, price: 0.00, max_staff_users: 2, max_products: 50, features: null, is_active: true, created_at: new Date(), updated_at: new Date() },
      { name: 'Monthly', code: 'monthly', duration_months: 1, duration_days: 0, price: 999.00, max_staff_users: 5, max_products: 500, features: null, is_active: true, created_at: new Date(), updated_at: new Date() },
      { name: 'Quarterly', code: 'quarterly', duration_months: 3, duration_days: 0, price: 2699.00, max_staff_users: 10, max_products: 1000, features: null, is_active: true, created_at: new Date(), updated_at: new Date() },
      { name: 'Half-Yearly', code: 'half_yearly', duration_months: 6, duration_days: 0, price: 4999.00, max_staff_users: 15, max_products: 2000, features: null, is_active: true, created_at: new Date(), updated_at: new Date() },
      { name: 'Yearly', code: 'yearly', duration_months: 12, duration_days: 0, price: 8999.00, max_staff_users: 25, max_products: 5000, features: null, is_active: true, created_at: new Date(), updated_at: new Date() },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('subscription_plans');
  },
};
