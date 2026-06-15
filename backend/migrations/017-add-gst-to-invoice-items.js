'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('invoice_items', 'gst_percent', {
      type: Sequelize.DECIMAL(5, 2),
      defaultValue: 0,
      after: 'discount_percent',
    });
    await queryInterface.addColumn('invoice_items', 'gst_amount', {
      type: Sequelize.DECIMAL(12, 2),
      defaultValue: 0,
      after: 'gst_percent',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('invoice_items', 'gst_amount');
    await queryInterface.removeColumn('invoice_items', 'gst_percent');
  },
};
