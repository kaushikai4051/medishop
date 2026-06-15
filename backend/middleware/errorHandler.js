module.exports = (err, req, res, next) => {
  console.error(err.stack);

  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({
      message: 'Validation error',
      errors: err.errors.map((e) => e.message),
    });
  }

  if (err.name === 'InsufficientStockError') {
    return res.status(400).json({ message: err.message, details: err.details });
  }

  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
};
