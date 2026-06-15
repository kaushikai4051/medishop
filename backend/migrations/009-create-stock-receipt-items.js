'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stock_receipt_items', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      stock_receipt_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'stock_receipts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      product_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      stock_batch_id: {
        type: Sequelize.INTEGER,
        references: { model: 'stock_batches', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      quantity_received: { type: Sequelize.INTEGER, allowNull: false },
      cost_price: { type: Sequelize.DECIMAL(10, 2) },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('stock_receipt_items');
  },
};
