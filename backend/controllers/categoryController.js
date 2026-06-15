const { Category } = require('../models');

exports.list = async (req, res, next) => {
  try {
    const categories = await Category.findAll({ order: [['sort_order', 'ASC']] });
    res.json(categories);
  } catch (err) {
    next(err);
  }
};
