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
  Setting: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  },
  sequelize: { authenticate: jest.fn().mockResolvedValue(true) },
}));

let app;
beforeAll(() => {
  const express = require('express');
  const authenticate = require('../middleware/authenticate');
  const errorHandler = require('../middleware/errorHandler');
  app = express();
  app.use(express.json());
  app.use('/api/settings', authenticate, require('../routes/settings'));
  app.use(errorHandler);
});

const { Setting } = require('../models');

const token = () =>
  `Bearer ${jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/settings', () => {
  it('returns settings as key-value map', async () => {
    Setting.findAll.mockResolvedValue([
      { key: 'shop_name', value: 'MediShop' },
      { key: 'near_expiry_days', value: '90' },
    ]);
    const res = await request(app).get('/api/settings').set('Authorization', token());
    expect(res.status).toBe(200);
    expect(res.body.shop_name).toBe('MediShop');
    expect(res.body.near_expiry_days).toBe('90');
  });
});

describe('PUT /api/settings', () => {
  it('updates existing setting', async () => {
    const mockSetting = { update: jest.fn().mockResolvedValue(true) };
    Setting.findOne.mockResolvedValue(mockSetting);

    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', token())
      .send({ shop_name: 'NewName' });

    expect(res.status).toBe(200);
    expect(mockSetting.update).toHaveBeenCalledWith(
      expect.objectContaining({ value: 'NewName' })
    );
  });

  it('creates setting when it does not exist', async () => {
    Setting.findOne.mockResolvedValue(null);
    Setting.create.mockResolvedValue({});

    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', token())
      .send({ new_key: 'new_value' });

    expect(res.status).toBe(200);
    expect(Setting.create).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'new_key', value: 'new_value', shop_id: 1 })
    );
  });
});
