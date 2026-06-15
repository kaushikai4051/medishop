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

jest.mock('../models', () => ({
  StockBatch: {
    findOne: jest.fn(),
  },
  Product: {},
  sequelize: { authenticate: jest.fn().mockResolvedValue(true) },
}));

let app;
beforeAll(() => {
  const express = require('express');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');
  app = express();
  app.use(express.json());
  app.use('/api/stock-batches', authenticate, require('../routes/stockBatches'));
  app.use(errorHandler);
});

const { StockBatch } = require('../models');

const token = () =>
  `Bearer ${jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/stock-batches/:id', () => {
  it('returns batch detail', async () => {
    StockBatch.findOne.mockResolvedValue({
      id: 1, batch_number: 'B001', quantity_remaining: 50,
    });
    const res = await request(app).get('/api/stock-batches/1').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body.batch_number).toBe('B001');
  });

  it('404 for unknown batch', async () => {
    StockBatch.findOne.mockResolvedValue(null);
    const res = await request(app).get('/api/stock-batches/9999').set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/stock-batches/:id', () => {
  it('updates batch successfully', async () => {
    const mockBatch = {
      id: 1, batch_number: 'B001', quantity_received: 100, quantity_remaining: 80,
      cost_price: 50,
      update: jest.fn().mockImplementation(async function (body) { Object.assign(this, body); return this; }),
    };
    StockBatch.findOne.mockResolvedValue(mockBatch);

    const res = await request(app)
      .put('/api/stock-batches/1')
      .set('Authorization', token())
      .send({ quantity_received: 100, quantity_remaining: 70, cost_price: 55 });

    expect(res.status).toBe(200);
  });

  it('400 when quantity_remaining is negative', async () => {
    const mockBatch = {
      id: 1, quantity_received: 100, quantity_remaining: 50,
      update: jest.fn(),
    };
    StockBatch.findOne.mockResolvedValue(mockBatch);

    const res = await request(app)
      .put('/api/stock-batches/1')
      .set('Authorization', token())
      .send({ quantity_received: 100, quantity_remaining: -1 });

    expect(res.status).toBe(400);
  });

  it('400 when quantity_remaining exceeds quantity_received', async () => {
    const mockBatch = {
      id: 1, quantity_received: 50, quantity_remaining: 30,
      update: jest.fn(),
    };
    StockBatch.findOne.mockResolvedValue(mockBatch);

    const res = await request(app)
      .put('/api/stock-batches/1')
      .set('Authorization', token())
      .send({ quantity_received: 50, quantity_remaining: 60 });

    expect(res.status).toBe(400);
  });
});
