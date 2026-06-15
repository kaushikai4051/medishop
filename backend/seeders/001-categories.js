'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('categories', [
      { id: 1, name: 'Tablets/Capsules', slug: 'tablets', icon: 'FaPills', sort_order: 1 },
      { id: 2, name: 'Syrups', slug: 'syrups', icon: 'FaFlask', sort_order: 2 },
      { id: 3, name: 'Injections', slug: 'injections', icon: 'FaSyringe', sort_order: 3 },
      { id: 4, name: 'Salines', slug: 'salines', icon: 'FaTint', sort_order: 4 },
      { id: 5, name: 'Eyedrops', slug: 'eyedrops', icon: 'FaEye', sort_order: 5 },
      { id: 6, name: 'Ointments', slug: 'ointments', icon: 'FaPrescriptionBottle', sort_order: 6 },
      { id: 7, name: 'Baby Foods', slug: 'babyfoods', icon: 'FaBaby', sort_order: 7 },
      { id: 8, name: 'Surgical Items', slug: 'surgical', icon: 'FaBandAid', sort_order: 8 },
      { id: 9, name: 'Miscellaneous', slug: 'misc', icon: 'FaBox', sort_order: 9 },
    ]);
  },
  async down(queryInterface) {
    await queryInterface.bulkDelete('categories', null, {});
  },
};
