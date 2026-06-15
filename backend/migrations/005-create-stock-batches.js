'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stock_batches', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      product_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      batch_number: { type: Sequelize.STRING(100), allowNull: false },
      expiry_date: { type: Sequelize.DATEONLY, allowNull: false },
      manufacture_date: { type: Sequelize.DATEONLY },
      quantity_received: { type: Sequelize.INTEGER, allowNull: false },
      quantity_remaining: { type: Sequelize.INTEGER, allowNull: false },
      cost_price: { type: Sequelize.DECIMAL(10, 2) },
      purchase_order_id: { type: Sequelize.INTEGER },
      created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('stock_batches', ['product_id']);
    await queryInterface.addIndex('stock_batches', ['expiry_date']);
    await queryInterface.addIndex('stock_batches', ['batch_number']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('stock_batches');
  },
};
