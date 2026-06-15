'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const INTEGER_NULL = { type: Sequelize.INTEGER, allowNull: true, defaultValue: null };

    // Core business tables
    await queryInterface.addColumn('suppliers', 'shop_id', INTEGER_NULL);
    await queryInterface.addColumn('products', 'shop_id', INTEGER_NULL);
    await queryInterface.addColumn('stock_batches', 'shop_id', INTEGER_NULL);
    await queryInterface.addColumn('purchase_orders', 'shop_id', INTEGER_NULL);
    await queryInterface.addColumn('stock_receipts', 'shop_id', INTEGER_NULL);
    await queryInterface.addColumn('invoices', 'shop_id', INTEGER_NULL);

    // Settings: add shop_id, change unique from (key) to (key, shop_id)
    await queryInterface.addColumn('settings', 'shop_id', INTEGER_NULL);
    await queryInterface.removeIndex('settings', 'key');
    await queryInterface.addIndex('settings', ['key', 'shop_id'], {
      unique: true,
      name: 'settings_key_shop_id',
    });

    // FK constraints
    const fkOpts = (table) => ({
      type: Sequelize.INTEGER,
      references: { model: 'shops', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    for (const table of ['suppliers', 'products', 'stock_batches', 'purchase_orders', 'stock_receipts', 'invoices', 'settings']) {
      await queryInterface.changeColumn(table, 'shop_id', fkOpts(table));
    }
  },

  async down(queryInterface) {
    // Remove FK and column from each table
    for (const table of ['suppliers', 'products', 'stock_batches', 'purchase_orders', 'stock_receipts', 'invoices']) {
      await queryInterface.removeColumn(table, 'shop_id');
    }

    // Restore settings unique index
    await queryInterface.removeIndex('settings', 'settings_key_shop_id');
    await queryInterface.removeColumn('settings', 'shop_id');
    await queryInterface.addIndex('settings', ['key'], { unique: true, name: 'settings_key' });
  },
};
