process.env.JWT_ACCESS_SECRET = 'test-access-secret';

const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../models', () => {
  const mockFindAndCountAll = jest.fn();
  const mockFindAll = jest.fn();
  const mockFindOne = jest.fn();
  const mockCreate = jest.fn();

  return {
    Product: { findAndCountAll: mockFindAndCountAll, findOne: mockFindOne, create: mockCreate },
    Category: {},
    Supplier: {},
    StockBatch: { findAll: mockFindAll },
    Setting: { findOne: jest.fn() },
    sequelize: {
      authenticate: jest.fn().mockResolvedValue(true),
      fn: jest.fn((name, col) => `${name}(${col})`),
      col: jest.fn((c) => c),
    },
    Op: require('sequelize').Op,
    fn: require('sequelize').fn,
    col: require('sequelize').col,
  };
});

jest.mock('../utils/dateHelpers', () => ({
  today: jest.fn(() => new Date()),
  addDays: jest.fn((n) => new Date(Date.now() + n * 86400000)),
}));

let app;
beforeAll(() => {
  const express = require('express');
  const cookieParser = require('cookie-parser');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');

  app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/products', authenticate, require('../routes/products'));
  app.use(errorHandler);
});

const { Product, StockBatch, Setting } = require('../models');
const { User } = jest.requireMock('../models');

const authToken = () =>
  jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

const mockUser = { id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1 };

// Patch authenticate to inject user without hitting DB
jest.mock('../middleware/authenticate', () => {
  const jwt = require('jsonwebtoken');
  return async (req, res, next) => {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ message: 'Access token required' });
    try {
      jwt.verify(auth.split(' ')[1], process.env.JWT_ACCESS_SECRET);
      req.user = { id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1 };
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired access token' });
    }
  };
});

beforeEach(() => jest.clearAllMocks());

const token = () => `Bearer ${authToken()}`;

describe('GET /api/products', () => {
  it('returns paginated list', async () => {
    const rows = [{ id: 1, name: 'Paracetamol', toJSON: () => ({ id: 1, name: 'Paracetamol' }) }];
    Product.findAndCountAll.mockResolvedValue({ count: 1, rows });
    StockBatch.findAll.mockResolvedValue([{ product_id: 1, total_stock: '10' }]);

    const res = await request(app)
      .get('/api/products')
      .set('Authorization', token());

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total', 1);
    expect(res.body.data).toHaveLength(1);
  });

  it('401 without auth', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/products/low-stock', () => {
  it('returns products below reorder level', async () => {
    const products = [
      { id: 1, reorder_level: 10, toJSON: () => ({ id: 1, reorder_level: 10 }) },
    ];
    Product.findAll = jest.fn().mockResolvedValue(products);
    StockBatch.findAll.mockResolvedValue([{ product_id: 1, total_stock: '5' }]);

    const res = await request(app)
      .get('/api/products/low-stock')
      .set('Authorization', token());

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe('GET /api/products/near-expiry', () => {
  it('returns near-expiry batches', async () => {
    Setting.findOne.mockResolvedValue({ value: '90' });
    StockBatch.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/products/near-expiry')
      .set('Authorization', token());

    expect(res.status).toBe(200);
  });
});

describe('GET /api/products/expired', () => {
  it('returns expired batches', async () => {
    StockBatch.findAll.mockResolvedValue([]);
    const res = await request(app)
      .get('/api/products/expired')
      .set('Authorization', token());
    expect(res.status).toBe(200);
  });
});

describe('POST /api/products', () => {
  it('creates product and returns 201', async () => {
    const created = { id: 5, name: 'Amoxil', sku: 'AMO-123' };
    Product.create.mockResolvedValue(created);

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', token())
      .send({ name: 'Amoxil', sale_price: 10 });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Amoxil');
  });
});

describe('GET /api/products/:id', () => {
  it('200 for existing product', async () => {
    Product.findOne.mockResolvedValue({
      id: 1, name: 'P', toJSON: () => ({ id: 1, name: 'P' }),
    });
    StockBatch.findAll.mockResolvedValue([{ total_stock: '20' }]);

    const res = await request(app)
      .get('/api/products/1')
      .set('Authorization', token());
    expect(res.status).toBe(200);
  });

  it('404 for unknown product', async () => {
    Product.findOne.mockResolvedValue(null);
    const res = await request(app)
      .get('/api/products/9999')
      .set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/products/:id', () => {
  it('updates and returns product', async () => {
    const mockProd = {
      id: 1, name: 'Old',
      update: jest.fn().mockImplementation(async function (body) { Object.assign(this, body); return this; }),
      toJSON: function () { return { id: this.id, name: this.name }; },
    };
    Product.findOne.mockResolvedValue(mockProd);

    const res = await request(app)
      .put('/api/products/1')
      .set('Authorization', token())
      .send({ name: 'New' });
    expect(res.status).toBe(200);
  });

  it('404 for unknown product', async () => {
    Product.findOne.mockResolvedValue(null);
    const res = await request(app)
      .put('/api/products/9999')
      .set('Authorization', token())
      .send({ name: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/products/:id', () => {
  it('soft-deletes product', async () => {
    const mockProd = { id: 1, update: jest.fn().mockResolvedValue(true) };
    Product.findOne.mockResolvedValue(mockProd);

    const res = await request(app)
      .delete('/api/products/1')
      .set('Authorization', token());
    expect(res.status).toBe(200);
    expect(mockProd.update).toHaveBeenCalledWith({ is_active: false });
  });

  it('404 for unknown product', async () => {
    Product.findOne.mockResolvedValue(null);
    const res = await request(app)
      .delete('/api/products/9999')
      .set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('GET /api/products/:id/batches', () => {
  it('returns batch list', async () => {
    Product.findOne.mockResolvedValue({ id: 1 });
    StockBatch.findAll.mockResolvedValue([{ id: 1, quantity_remaining: 50 }]);

    const res = await request(app)
      .get('/api/products/1/batches')
      .set('Authorization', token());
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
