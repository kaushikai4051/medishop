const { Setting } = require('../models');

exports.getAll = async (req, res, next) => {
  try {
    const settings = await Setting.findAll({ where: { shop_id: req.user.shop_id } });
    const map = {};
    settings.forEach((s) => (map[s.key] = s.value));
    res.json(map);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const shopId = req.user.shop_id;
    const updates = req.body; // { key: value, ... }
    for (const [key, value] of Object.entries(updates)) {
      const existing = await Setting.findOne({ where: { key, shop_id: shopId } });
      if (existing) {
        await existing.update({ value, updated_at: new Date() });
      } else {
        await Setting.create({ key, value, shop_id: shopId, updated_at: new Date() });
      }
    }
    res.json({ message: 'Settings updated' });
  } catch (err) {
    next(err);
  }
};
