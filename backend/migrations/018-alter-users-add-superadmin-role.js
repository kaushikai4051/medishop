'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'role', {
      type: Sequelize.ENUM('superadmin', 'admin', 'staff'),
      allowNull: false,
      defaultValue: 'admin',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove superadmin users first to avoid constraint violation
    await queryInterface.sequelize.query(
      "DELETE FROM users WHERE role = 'superadmin'"
    );
    await queryInterface.changeColumn('users', 'role', {
      type: Sequelize.ENUM('admin', 'staff'),
      allowNull: false,
      defaultValue: 'admin',
    });
  },
};
