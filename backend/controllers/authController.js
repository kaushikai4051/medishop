const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, Shop, Setting, sequelize } = require('../models');
const emailService = require('../services/emailService');

const IS_PROD = process.env.NODE_ENV === 'production';

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: IS_PROD ? 'none' : 'strict', // 'none' required for cross-domain (Vercel ↔ Railway)
  secure: IS_PROD,                        // 'none' requires secure:true
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function signAccess(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
  });
}

function signRefresh(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
  });
}

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    const user = await User.findOne({ where: { email } });
    if (!user || !(await user.validatePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const accessToken = signAccess(user);
    const refreshToken = signRefresh(user);

    await user.update({ refresh_token: refreshToken });

    res.cookie('refreshToken', refreshToken, COOKIE_OPTS);
    res.json({
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      const user = await User.findOne({ where: { refresh_token: token } });
      if (user) await user.update({ refresh_token: null });
    }
    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out' });
  } catch (err) {
    next(err);
  }
};

exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: 'No refresh token' });

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const user = await User.findOne({ where: { id: decoded.id, refresh_token: token } });
    if (!user) return res.status(401).json({ message: 'Refresh token revoked' });

    const accessToken = signAccess(user);
    res.json({
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

exports.me = async (req, res) => {
  res.json({ user: req.user });
};

exports.register = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { shopName, shopAddress, shopPhone, name, email, password, phone } = req.body;

    if (!shopName || !name || !email || !password) {
      await t.rollback();
      return res.status(400).json({ message: 'Shop name, admin name, email, and password are required' });
    }

    const existing = await User.findOne({ where: { email }, transaction: t });
    if (existing) {
      await t.rollback();
      return res.status(409).json({ message: 'Email already registered' });
    }

    const shop = await Shop.create(
      { name: shopName, address: shopAddress || null, phone: shopPhone || null },
      { transaction: t }
    );

    const user = await User.create(
      { name, email, password, phone: phone || null, role: 'admin', shop_id: shop.id },
      { transaction: t }
    );

    // Seed default settings for the new shop
    const now = new Date();
    await Setting.bulkCreate([
      { key: 'near_expiry_days', value: '90', shop_id: shop.id, updated_at: now },
      { key: 'shop_name', value: shopName, shop_id: shop.id, updated_at: now },
      { key: 'shop_address', value: shopAddress || '', shop_id: shop.id, updated_at: now },
      { key: 'shop_phone', value: shopPhone || '', shop_id: shop.id, updated_at: now },
    ], { transaction: t });

    await t.commit();

    const accessToken = signAccess(user);
    const refreshToken = signRefresh(user);
    await user.update({ refresh_token: refreshToken });

    res.cookie('refreshToken', refreshToken, COOKIE_OPTS);
    res.status(201).json({
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ where: { email } });

    // Always respond with 200 to avoid email enumeration
    if (!user || !user.is_active) {
      return res.json({ message: 'If that email is registered, a reset link has been sent.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await user.update({
      reset_password_token: hashedToken,
      reset_password_expires: expires,
    });

    await emailService.sendPasswordResetEmail(user.email, user.name, rawToken);

    res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ message: 'Token and new password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      where: {
        reset_password_token: hashedToken,
      },
    });

    if (!user || !user.reset_password_expires || user.reset_password_expires < new Date()) {
      return res.status(400).json({ message: 'Reset link is invalid or has expired' });
    }

    await user.update({
      password,
      reset_password_token: null,
      reset_password_expires: null,
      refresh_token: null, // invalidate all active sessions
    });

    res.json({ message: 'Password has been reset. You can now log in.' });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!(await user.validatePassword(currentPassword))) {
      return res.status(400).json({ message: 'Current password incorrect' });
    }

    await user.update({ password: newPassword });
    res.json({ message: 'Password updated' });
  } catch (err) {
    next(err);
  }
};
