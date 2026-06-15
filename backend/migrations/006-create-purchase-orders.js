'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_orders', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      supplier_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'suppliers', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      order_number: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      status: {
        type: Sequelize.ENUM('draft', 'sent', 'received', 'partial', 'cancelled'),
        defaultValue: 'draft',
      },
      order_date: { type: Sequelize.DATEONLY, allowNull: false },
      expected_delivery_date: { type: Sequelize.DATEONLY },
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

    // Now add FK from stock_batches to purchase_orders
    await queryInterface.addConstraint('stock_batches', {
      fields: ['purchase_order_id'],
      type: 'foreign key',
      name: 'fk_stock_batches_purchase_order',
      references: { table: 'purchase_orders', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
  },
  async down(queryInterface) {
    await queryInterface.removeConstraint('stock_batches', 'fk_stock_batches_purchase_order');
    await queryInterface.dropTable('purchase_orders');
  },
};
