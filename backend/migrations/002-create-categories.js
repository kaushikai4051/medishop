'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categories', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(100), allowNull: false },
      slug: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      icon: { type: Sequelize.STRING(50) },
      sort_order: { type: Sequelize.INTEGER, defaultValue: 0 },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('categories');
  },
};
