'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_items', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      purchase_order_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'purchase_orders', key: 'id' },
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
      quantity_ordered: { type: Sequelize.INTEGER, allowNull: false },
      quantity_received: { type: Sequelize.INTEGER, defaultValue: 0 },
      unit_cost: { type: Sequelize.DECIMAL(10, 2) },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_items');
  },
};
