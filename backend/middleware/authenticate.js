const jwt = require('jsonwebtoken');
const { User, Shop } = require('../models');

module.exports = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Access token required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findByPk(decoded.id, {
      attributes: ['id', 'name', 'email', 'role', 'shop_id', 'is_active'],
      include: [
        {
          model: Shop,
          as: 'shop',
          attributes: ['id', 'name', 'is_active', 'subscription_status', 'subscription_expires_at', 'max_staff_users', 'max_products'],
          required: false,
        },
      ],
    });
    if (!user) return res.status(401).json({ message: 'User not found' });
    if (user.is_active === false) return res.status(401).json({ message: 'Account deactivated' });
    if (user.shop && user.shop.is_active === false) {
      return res.status(403).json({ message: 'Your company account has been deactivated' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired access token' });
  }
};
