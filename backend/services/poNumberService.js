const { Op } = require('sequelize');
const { PurchaseOrder } = require('../models');

async function generatePONumber(transaction) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `PO-${dateStr}-`;

  const last = await PurchaseOrder.findOne({
    where: { order_number: { [Op.like]: `${prefix}%` } },
    order: [['order_number', 'DESC']],
    transaction,
  });

  let seq = 1;
  if (last) {
    const parts = last.order_number.split('-');
    seq = parseInt(parts[parts.length - 1]) + 1;
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}

module.exports = { generatePONumber };
