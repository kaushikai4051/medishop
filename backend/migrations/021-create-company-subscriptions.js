'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('company_subscriptions', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      shop_id: { type: Sequelize.INTEGER, allowNull: false },
      plan_id: { type: Sequelize.INTEGER, allowNull: false },
      status: {
        type: Sequelize.ENUM('trial', 'active', 'expired', 'suspended', 'cancelled'),
        allowNull: false,
        defaultValue: 'trial',
      },
      starts_at: { type: Sequelize.DATEONLY, allowNull: false },
      expires_at: { type: Sequelize.DATEONLY, allowNull: false },
      amount_paid: { type: Sequelize.DECIMAL(10, 2), allowNull: false, defaultValue: 0.00 },
      payment_reference: { type: Sequelize.STRING(100), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_by: { type: Sequelize.INTEGER, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addConstraint('company_subscriptions', {
      fields: ['shop_id'],
      type: 'foreign key',
      name: 'fk_cs_shop',
      references: { table: 'shops', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });

    await queryInterface.addConstraint('company_subscriptions', {
      fields: ['plan_id'],
      type: 'foreign key',
      name: 'fk_cs_plan',
      references: { table: 'subscription_plans', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });

    await queryInterface.addConstraint('company_subscriptions', {
      fields: ['created_by'],
      type: 'foreign key',
      name: 'fk_cs_created_by',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });

    await queryInterface.addIndex('company_subscriptions', ['shop_id', 'status'], { name: 'idx_cs_shop_status' });
    await queryInterface.addIndex('company_subscriptions', ['expires_at'], { name: 'idx_cs_expires' });
    await queryInterface.addIndex('company_subscriptions', ['status'], { name: 'idx_cs_status' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('company_subscriptions');
  },
};
