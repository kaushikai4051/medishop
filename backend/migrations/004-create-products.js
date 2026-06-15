'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('products', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      category_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'categories', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      supplier_id: {
        type: Sequelize.INTEGER,
        references: { model: 'suppliers', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      name: { type: Sequelize.STRING(200), allowNull: false },
      generic_name: { type: Sequelize.STRING(200) },
      sku: { type: Sequelize.STRING(100), unique: true },
      unit: { type: Sequelize.STRING(30), defaultValue: 'piece' },
      pack_size: { type: Sequelize.INTEGER, defaultValue: 1 },
      hsn_code: { type: Sequelize.STRING(20) },
      gst_percent: { type: Sequelize.DECIMAL(5, 2), defaultValue: 0 },
      reorder_level: { type: Sequelize.INTEGER, defaultValue: 10 },
      reorder_quantity: { type: Sequelize.INTEGER, defaultValue: 50 },
      sale_price: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
      is_active: { type: Sequelize.BOOLEAN, defaultValue: true },
      created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('products', ['category_id']);
    await queryInterface.addIndex('products', ['supplier_id']);
    await queryInterface.addIndex('products', ['name']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('products');
  },
};
