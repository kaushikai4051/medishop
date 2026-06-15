'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('settings', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      key: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      value: { type: Sequelize.TEXT, allowNull: false },
      updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
    });

    await queryInterface.bulkInsert('settings', [
      { key: 'near_expiry_days', value: '90', updated_at: new Date() },
      { key: 'shop_name', value: 'Medical Shop', updated_at: new Date() },
      { key: 'shop_address', value: '', updated_at: new Date() },
      { key: 'shop_phone', value: '', updated_at: new Date() },
    ]);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('settings');
  },
};
