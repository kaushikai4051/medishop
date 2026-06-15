process.env.JWT_ACCESS_SECRET = 'test-access-secret';

const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../middleware/authenticate', () => {
  const jwt = require('jsonwebtoken');
  return async (req, res, next) => {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ message: 'Access token required' });
    try {
      jwt.verify(auth.split(' ')[1], process.env.JWT_ACCESS_SECRET);
      req.user = { id: 1, role: 'admin', shop_id: 1 };
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired access token' });
    }
  };
});

const mockTransaction = {
  commit: jest.fn().mockResolvedValue(true),
  rollback: jest.fn().mockResolvedValue(true),
};

jest.mock('../models', () => ({
  Invoice: {
    findAndCountAll: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  InvoiceItem: { create: jest.fn() },
  Product: { findOne: jest.fn() },
  StockBatch: {
    decrement: jest.fn().mockResolvedValue(true),
    increment: jest.fn().mockResolvedValue(true),
  },
  Category: {},
  Setting: { findAll: jest.fn() },
  sequelize: {
    authenticate: jest.fn().mockResolvedValue(true),
    transaction: jest.fn().mockResolvedValue(mockTransaction),
  },
  Op: require('sequelize').Op,
}));

jest.mock('../services/fefoService', () => ({
  fefoAllocate: jest.fn().mockResolvedValue([
    { stock_batch_id: 1, batch_number: 'B001', expiry_date: '2026-12-31', quantity_allocated: 2 },
  ]),
}));

jest.mock('../services/invoiceNumberService', () => ({
  generateInvoiceNumber: jest.fn().mockResolvedValue('INV-20260001'),
}));

jest.mock('../services/pdfService', () => ({
  generateInvoicePDF: jest.fn(),
}));

jest.mock('../utils/dateHelpers', () => ({
  today: jest.fn(() => '2026-06-14'),
  addDays: jest.fn((n) => new Date(Date.now() + n * 86400000)),
}));

let app;
beforeAll(() => {
  const express = require('express');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');
  app = express();
  app.use(express.json());
  app.use('/api/invoices', authenticate, require('../routes/invoices'));
  app.use(errorHandler);
});

const { Invoice, InvoiceItem, Product, StockBatch } = require('../models');

const token = () =>
  `Bearer ${jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/invoices', () => {
  it('returns paginated invoice list', async () => {
    Invoice.findAndCountAll.mockResolvedValue({ count: 2, rows: [{ id: 1 }, { id: 2 }] });
    const res = await request(app).get('/api/invoices').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
  });
});

describe('GET /api/invoices/today', () => {
  it('returns count and total for today', async () => {
    Invoice.findAll.mockResolvedValue([
      { id: 1, grand_total: '500.00' },
      { id: 2, grand_total: '250.00' },
    ]);
    const res = await request(app).get('/api/invoices/today').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.total).toBeCloseTo(750);
  });
});

describe('GET /api/invoices/:id', () => {
  it('returns invoice with items', async () => {
    Invoice.findOne.mockResolvedValue({ id: 1, invoice_number: 'INV-001', items: [] });
    const res = await request(app).get('/api/invoices/1').set('Authorization', token());
    expect(res.status).toBe(200);
  });

  it('404 for unknown invoice', async () => {
    Invoice.findOne.mockResolvedValue(null);
    const res = await request(app).get('/api/invoices/9999').set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('POST /api/invoices', () => {
  it('400 when no items', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', token())
      .send({ items: [] });
    expect(res.status).toBe(400);
  });

  it('creates invoice with items', async () => {
    Product.findOne.mockResolvedValue({ id: 1, gst_percent: '5', shop_id: 1 });
    const created = { id: 10, invoice_number: 'INV-20260001', items: [] };
    Invoice.create.mockResolvedValue({ id: 10 });
    Invoice.findByPk.mockResolvedValue(created);
    InvoiceItem.create.mockResolvedValue({});

    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', token())
      .send({
        items: [{ product_id: 1, quantity: 2, unit_price: 100, discount_percent: 0 }],
        payment_method: 'cash',
      });

    expect(res.status).toBe(201);
  });
});

describe('PUT /api/invoices/:id/cancel', () => {
  it('cancels invoice and restores stock', async () => {
    Invoice.findOne.mockResolvedValue({
      id: 1, is_cancelled: false,
      items: [{ stock_batch_id: 1, quantity: 3 }],
      update: jest.fn().mockResolvedValue(true),
    });
    const res = await request(app)
      .put('/api/invoices/1/cancel')
      .set('Authorization', token());
    expect(res.status).toBe(200);
    expect(StockBatch.increment).toHaveBeenCalled();
  });

  it('400 when already cancelled', async () => {
    Invoice.findOne.mockResolvedValue({
      id: 1, is_cancelled: true, items: [],
    });
    const res = await request(app)
      .put('/api/invoices/1/cancel')
      .set('Authorization', token());
    expect(res.status).toBe(400);
  });
});
