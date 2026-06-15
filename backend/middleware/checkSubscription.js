module.exports = (req, res, next) => {
  if (req.user.role === 'superadmin') return next();

  const status = req.user.shop?.subscription_status;
  if (status === 'expired' || status === 'suspended') {
    return res.status(403).json({
      message: 'Your subscription has expired or been suspended. Please contact support.',
      code: 'SUBSCRIPTION_EXPIRED',
    });
  }
  next();
};
