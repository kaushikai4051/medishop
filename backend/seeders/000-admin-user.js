'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const hashedPassword = await bcrypt.hash('Admin@123', 12);

    await queryInterface.bulkInsert('users', [
      {
        name: 'Admin',
        email: 'admin@medicalinventory.com',
        password: hashedPassword,
        phone: null,
        role: 'admin',
        refresh_token: null,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { email: 'admin@medicalinventory.com' }, {});
  },
};
