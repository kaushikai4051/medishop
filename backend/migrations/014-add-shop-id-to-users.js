'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'shop_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'shops', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('users', 'is_active', {
      type: Sequelize.BOOLEAN,
      defaultValue: true,
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'shop_id');
    await queryInterface.removeColumn('users', 'is_active');
  },
};
