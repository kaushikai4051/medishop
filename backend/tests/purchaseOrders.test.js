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
  PurchaseOrder: {
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  PurchaseOrderItem: {
    bulkCreate: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
  },
  Supplier: {},
  Product: {},
  StockBatch: { create: jest.fn() },
  StockReceipt: { create: jest.fn() },
  StockReceiptItem: { create: jest.fn() },
  sequelize: {
    authenticate: jest.fn().mockResolvedValue(true),
    transaction: jest.fn().mockResolvedValue(mockTransaction),
  },
  Op: require('sequelize').Op,
}));

jest.mock('../services/poNumberService', () => ({
  generatePONumber: jest.fn().mockResolvedValue('PO-20260001'),
}));

let app;
beforeAll(() => {
  const express = require('express');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');
  app = express();
  app.use(express.json());
  app.use('/api/purchase-orders', authenticate, require('../routes/purchaseOrders'));
  app.use(errorHandler);
});

const { PurchaseOrder, PurchaseOrderItem, StockBatch, StockReceipt, StockReceiptItem } = require('../models');

const token = () =>
  `Bearer ${jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/purchase-orders', () => {
  it('returns paginated list', async () => {
    PurchaseOrder.findAndCountAll.mockResolvedValue({ count: 1, rows: [{ id: 1 }] });
    const res = await request(app).get('/api/purchase-orders').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
  });

  it('filters by status', async () => {
    PurchaseOrder.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });
    const res = await request(app).get('/api/purchase-orders?status=draft').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(PurchaseOrder.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: 'draft' }) })
    );
  });
});

describe('POST /api/purchase-orders', () => {
  it('creates PO with items and returns 201', async () => {
    const createdPO = { id: 5, order_number: 'PO-20260001' };
    PurchaseOrder.create.mockResolvedValue(createdPO);
    PurchaseOrder.findByPk.mockResolvedValue({ ...createdPO, items: [] });

    const res = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', token())
      .send({
        supplier_id: 1,
        order_date: '2026-06-14',
        items: [{ product_id: 1, quantity_ordered: 10, unit_cost: 50 }],
      });

    expect(res.status).toBe(201);
    expect(PurchaseOrderItem.bulkCreate).toHaveBeenCalled();
  });
});

describe('GET /api/purchase-orders/:id', () => {
  it('returns PO with items and supplier', async () => {
    PurchaseOrder.findOne.mockResolvedValue({ id: 1, items: [], Supplier: { id: 1, name: 'S' } });
    const res = await request(app).get('/api/purchase-orders/1').set('Authorization', token());
    expect(res.status).toBe(200);
  });

  it('404 for unknown PO', async () => {
    PurchaseOrder.findOne.mockResolvedValue(null);
    const res = await request(app).get('/api/purchase-orders/9999').set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('POST /api/purchase-orders/:id/receive', () => {
  it('receives stock and updates PO status', async () => {
    PurchaseOrder.findOne.mockResolvedValue({
      id: 1, supplier_id: 1, status: 'draft',
      update: jest.fn().mockResolvedValue(true),
    });
    StockReceipt.create.mockResolvedValue({ id: 10 });
    StockBatch.create.mockResolvedValue({ id: 20 });
    StockReceiptItem.create.mockResolvedValue({});
    PurchaseOrderItem.findOne.mockResolvedValue({
      quantity_ordered: 10, quantity_received: 0,
      update: jest.fn().mockResolvedValue(true),
    });

    const res = await request(app)
      .post('/api/purchase-orders/1/receive')
      .set('Authorization', token())
      .send({
        received_date: '2026-06-14',
        items: [{
          product_id: 1, batch_number: 'B001', expiry_date: '2027-01-01',
          quantity_received: 10, cost_price: 45,
        }],
      });

    expect(res.status).toBe(200);
    expect(StockBatch.create).toHaveBeenCalled();
  });
});

describe('DELETE /api/purchase-orders/:id (cancel)', () => {
  it('cancels draft PO', async () => {
    PurchaseOrder.findOne.mockResolvedValue({
      id: 1, status: 'draft',
      update: jest.fn().mockResolvedValue(true),
    });
    const res = await request(app).delete('/api/purchase-orders/1').set('Authorization', token());
    expect(res.status).toBe(200);
  });

  it('400 if PO is not draft', async () => {
    PurchaseOrder.findOne.mockResolvedValue({
      id: 1, status: 'received',
      update: jest.fn(),
    });
    const res = await request(app).delete('/api/purchase-orders/1').set('Authorization', token());
    expect(res.status).toBe(400);
  });
});
