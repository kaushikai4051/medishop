'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('shops', 'email', {
      type: Sequelize.STRING(150),
      allowNull: true,
      after: 'phone',
    });

    await queryInterface.addColumn('shops', 'created_by', {
      type: Sequelize.INTEGER,
      allowNull: true,
      after: 'is_active',
    });

    await queryInterface.addConstraint('shops', {
      fields: ['created_by'],
      type: 'foreign key',
      name: 'fk_shops_created_by',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await queryInterface.addColumn('shops', 'subscription_status', {
      type: Sequelize.ENUM('trial', 'active', 'expired', 'suspended', 'cancelled'),
      allowNull: false,
      defaultValue: 'trial',
      after: 'created_by',
    });

    await queryInterface.addColumn('shops', 'subscription_expires_at', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'subscription_status',
    });

    await queryInterface.addColumn('shops', 'max_staff_users', {
      type: Sequelize.SMALLINT,
      allowNull: false,
      defaultValue: 2,
      after: 'subscription_expires_at',
    });

    await queryInterface.addColumn('shops', 'max_products', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 50,
      after: 'max_staff_users',
    });

    await queryInterface.addIndex('shops', ['subscription_status'], {
      name: 'idx_shops_subscription_status',
    });

    await queryInterface.addIndex('shops', ['subscription_expires_at'], {
      name: 'idx_shops_expires',
    });

    // Backfill existing active shops with yearly-plan limits
    await queryInterface.sequelize.query(`
      UPDATE shops
      SET subscription_status = 'active',
          subscription_expires_at = DATE_ADD(CURDATE(), INTERVAL 1 YEAR),
          max_staff_users = 25,
          max_products = 5000
      WHERE is_active = 1
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('shops', 'idx_shops_expires');
    await queryInterface.removeIndex('shops', 'idx_shops_subscription_status');
    await queryInterface.removeColumn('shops', 'max_products');
    await queryInterface.removeColumn('shops', 'max_staff_users');
    await queryInterface.removeColumn('shops', 'subscription_expires_at');
    await queryInterface.removeColumn('shops', 'subscription_status');
    await queryInterface.removeConstraint('shops', 'fk_shops_created_by');
    await queryInterface.removeColumn('shops', 'created_by');
    await queryInterface.removeColumn('shops', 'email');
  },
};
