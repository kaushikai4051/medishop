'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const hashedPassword = await bcrypt.hash('SuperAdmin@123', 12);

    await queryInterface.bulkInsert('users', [
      {
        name: 'Super Admin',
        email: 'superadmin@medishop.com',
        password: hashedPassword,
        phone: null,
        role: 'superadmin',
        shop_id: null,
        is_active: true,
        refresh_token: null,
        reset_password_token: null,
        reset_password_expires: null,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { email: 'superadmin@medishop.com' }, {});
  },
};
