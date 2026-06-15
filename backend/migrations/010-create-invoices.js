'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('invoices', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      invoice_number: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      customer_name: { type: Sequelize.STRING(200), defaultValue: 'Walk-in Customer' },
      customer_phone: { type: Sequelize.STRING(20) },
      customer_address: { type: Sequelize.TEXT },
      sale_date: { type: Sequelize.DATEONLY, allowNull: false },
      subtotal: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      discount_percent: { type: Sequelize.DECIMAL(5, 2), defaultValue: 0 },
      discount_amount: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      tax_amount: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      grand_total: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      payment_method: {
        type: Sequelize.ENUM('cash', 'card', 'upi', 'credit'),
        defaultValue: 'cash',
      },
      payment_status: {
        type: Sequelize.ENUM('paid', 'pending', 'partial'),
        defaultValue: 'paid',
      },
      is_cancelled: { type: Sequelize.BOOLEAN, defaultValue: false },
      notes: { type: Sequelize.TEXT },
      created_by: {
        type: Sequelize.INTEGER,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('invoices', ['sale_date']);
    await queryInterface.addIndex('invoices', ['invoice_number']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('invoices');
  },
};
