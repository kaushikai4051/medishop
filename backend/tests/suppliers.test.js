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
  Supplier: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  },
  PurchaseOrder: {},
  sequelize: { authenticate: jest.fn().mockResolvedValue(true) },
  Op: require('sequelize').Op,
}));

let app;
beforeAll(() => {
  const express = require('express');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');

  app = express();
  app.use(express.json());
  app.use('/api/suppliers', authenticate, require('../routes/suppliers'));
  app.use(errorHandler);
});

const { Supplier } = require('../models');

const token = () =>
  `Bearer ${jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/suppliers', () => {
  it('returns all suppliers', async () => {
    Supplier.findAll.mockResolvedValue([{ id: 1, name: 'MedPharma', is_active: true }]);
    const res = await request(app).get('/api/suppliers').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('filters by active=true', async () => {
    Supplier.findAll.mockResolvedValue([{ id: 1, is_active: true }]);
    const res = await request(app).get('/api/suppliers?active=true').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(Supplier.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ is_active: true }) })
    );
  });

  it('filters by active=false', async () => {
    Supplier.findAll.mockResolvedValue([]);
    const res = await request(app).get('/api/suppliers?active=false').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(Supplier.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ is_active: false }) })
    );
  });

  it('401 without auth', async () => {
    const res = await request(app).get('/api/suppliers');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/suppliers', () => {
  it('creates supplier and returns 201', async () => {
    Supplier.create.mockResolvedValue({ id: 3, name: 'NewSup', shop_id: 1 });
    const res = await request(app)
      .post('/api/suppliers')
      .set('Authorization', token())
      .send({ name: 'NewSup', email: 'sup@x.com' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('NewSup');
  });
});

describe('GET /api/suppliers/:id', () => {
  it('200 for existing supplier', async () => {
    Supplier.findOne.mockResolvedValue({ id: 1, name: 'MedPharma' });
    const res = await request(app).get('/api/suppliers/1').set('Authorization', token());
    expect(res.status).toBe(200);
  });

  it('404 for unknown supplier', async () => {
    Supplier.findOne.mockResolvedValue(null);
    const res = await request(app).get('/api/suppliers/9999').set('Authorization', token());
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/suppliers/:id', () => {
  it('updates supplier', async () => {
    const mockSup = {
      id: 1, name: 'Old',
      update: jest.fn().mockImplementation(async function (body) { Object.assign(this, body); return this; }),
    };
    Supplier.findOne.mockResolvedValue(mockSup);
    const res = await request(app)
      .put('/api/suppliers/1')
      .set('Authorization', token())
      .send({ name: 'Updated' });
    expect(res.status).toBe(200);
  });

  it('404 for unknown supplier', async () => {
    Supplier.findOne.mockResolvedValue(null);
    const res = await request(app)
      .put('/api/suppliers/9999')
      .set('Authorization', token())
      .send({ name: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/suppliers/:id', () => {
  it('soft-deactivates supplier', async () => {
    const mockSup = { id: 1, update: jest.fn().mockResolvedValue(true) };
    Supplier.findOne.mockResolvedValue(mockSup);
    const res = await request(app).delete('/api/suppliers/1').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(mockSup.update).toHaveBeenCalledWith({ is_active: false });
  });
});

describe('PUT /api/suppliers/:id/toggle', () => {
  it('toggles is_active from true to false', async () => {
    const mockSup = {
      id: 1, is_active: true,
      update: jest.fn().mockImplementation(async function (body) { Object.assign(this, body); return this; }),
    };
    Supplier.findOne.mockResolvedValue(mockSup);
    const res = await request(app).put('/api/suppliers/1/toggle').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(mockSup.update).toHaveBeenCalledWith({ is_active: false });
  });

  it('toggles is_active from false to true', async () => {
    const mockSup = {
      id: 1, is_active: false,
      update: jest.fn().mockImplementation(async function (body) { Object.assign(this, body); return this; }),
    };
    Supplier.findOne.mockResolvedValue(mockSup);
    const res = await request(app).put('/api/suppliers/1/toggle').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(mockSup.update).toHaveBeenCalledWith({ is_active: true });
  });

  it('404 for unknown supplier', async () => {
    Supplier.findOne.mockResolvedValue(null);
    const res = await request(app).put('/api/suppliers/9999/toggle').set('Authorization', token());
    expect(res.status).toBe(404);
  });
});
