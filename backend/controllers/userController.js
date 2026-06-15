const { User, Shop } = require('../models');

exports.list = async (req, res, next) => {
  try {
    const users = await User.findAll({
      where: { shop_id: req.user.shop_id },
      attributes: ['id', 'name', 'email', 'phone', 'role', 'is_active', 'created_at'],
      order: [['created_at', 'DESC']],
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    // Enforce plan staff limit
    if (role !== 'admin') {
      const [shop, currentStaffCount] = await Promise.all([
        Shop.findByPk(req.user.shop_id, { attributes: ['max_staff_users'] }),
        User.count({ where: { shop_id: req.user.shop_id, role: 'staff', is_active: true } }),
      ]);
      if (shop && currentStaffCount >= shop.max_staff_users) {
        return res.status(403).json({
          message: `Your plan allows a maximum of ${shop.max_staff_users} staff accounts. Please upgrade your subscription.`,
          code: 'STAFF_LIMIT_REACHED',
        });
      }
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) return res.status(409).json({ message: 'Email already registered' });

    const user = await User.create({
      name,
      email,
      password,
      phone: phone || null,
      role: role === 'admin' ? 'admin' : 'staff',
      shop_id: req.user.shop_id,
    });

    res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      is_active: user.is_active,
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const user = await User.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Prevent the only admin from demoting themselves
    if (user.id === req.user.id && req.body.role === 'staff') {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }

    const { name, phone, role, is_active } = req.body;
    await user.update({
      name: name ?? user.name,
      phone: phone ?? user.phone,
      role: role ?? user.role,
      is_active: is_active ?? user.is_active,
    });

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      is_active: user.is_active,
    });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const user = await User.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.id === req.user.id) {
      return res.status(400).json({ message: 'Cannot deactivate your own account' });
    }

    await user.update({ is_active: false, refresh_token: null });
    res.json({ message: 'User deactivated' });
  } catch (err) {
    next(err);
  }
};
