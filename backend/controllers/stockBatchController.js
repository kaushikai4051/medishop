const { StockBatch, Product } = require('../models');

exports.get = async (req, res, next) => {
  try {
    const batch = await StockBatch.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
      include: [{ model: Product, attributes: ['id', 'name'] }],
    });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    res.json(batch);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const batch = await StockBatch.findOne({
      where: { id: req.params.id, shop_id: req.user.shop_id },
    });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    const { batch_number, expiry_date, manufacture_date, cost_price, quantity_received, quantity_remaining } = req.body;

    const newReceived = quantity_received !== undefined ? parseInt(quantity_received) : batch.quantity_received;
    const newRemaining = quantity_remaining !== undefined ? parseInt(quantity_remaining) : batch.quantity_remaining;

    if (newRemaining < 0) {
      return res.status(400).json({ message: 'Quantity remaining cannot be negative' });
    }
    if (newRemaining > newReceived) {
      return res.status(400).json({ message: 'Quantity remaining cannot exceed quantity received' });
    }

    await batch.update({
      batch_number: batch_number ?? batch.batch_number,
      expiry_date: expiry_date ?? batch.expiry_date,
      manufacture_date: manufacture_date ?? batch.manufacture_date,
      cost_price: cost_price !== undefined ? parseFloat(cost_price) : batch.cost_price,
      quantity_received: newReceived,
      quantity_remaining: newRemaining,
    });

    res.json(batch);
  } catch (err) {
    next(err);
  }
};
