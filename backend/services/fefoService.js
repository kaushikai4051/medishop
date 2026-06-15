const { Op } = require('sequelize');
const { StockBatch } = require('../models');
const { today } = require('../utils/dateHelpers');

class InsufficientStockError extends Error {
  constructor(productId, needed, available) {
    super(`Insufficient stock for product ${productId}: needed ${needed}, available ${available}`);
    this.name = 'InsufficientStockError';
    this.details = { productId, needed, available };
  }
}

/**
 * Allocates stock batches for a product using FEFO (First Expiry First Out).
 * Uses SELECT FOR UPDATE to prevent concurrent over-allocation.
 *
 * @returns Array of allocation entries: [{ stock_batch_id, batch_number, expiry_date, quantity_allocated, cost_price }]
 */
async function fefoAllocate(productId, quantityNeeded, transaction) {
  const batches = await StockBatch.findAll({
    where: {
      product_id: productId,
      quantity_remaining: { [Op.gt]: 0 },
      expiry_date: { [Op.gte]: today() },
    },
    order: [['expiry_date', 'ASC']],
    lock: transaction.LOCK.UPDATE,
    transaction,
  });

  const totalAvailable = batches.reduce((sum, b) => sum + b.quantity_remaining, 0);
  if (totalAvailable < quantityNeeded) {
    throw new InsufficientStockError(productId, quantityNeeded, totalAvailable);
  }

  const allocation = [];
  let remaining = quantityNeeded;

  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity_remaining, remaining);
    allocation.push({
      stock_batch_id: batch.id,
      batch_number: batch.batch_number,
      expiry_date: batch.expiry_date,
      quantity_allocated: take,
      cost_price: parseFloat(batch.cost_price) || 0,
    });
    remaining -= take;
  }

  return allocation;
}

module.exports = { fefoAllocate, InsufficientStockError };
