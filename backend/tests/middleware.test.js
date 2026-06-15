process.env.JWT_ACCESS_SECRET = 'test-access-secret';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const express = require('express');

jest.mock('../models', () => ({
  User: { findByPk: jest.fn() },
  sequelize: { authenticate: jest.fn().mockResolvedValue(true) },
}));

const { User } = require('../models');
const authenticate = require('../middleware/authenticate');

// Minimal test app
const app = express();
app.get('/protected', authenticate, (req, res) => res.json({ user: req.user }));

beforeEach(() => jest.clearAllMocks());

describe('authenticate middleware', () => {
  it('passes request with valid JWT (sets req.user)', async () => {
    const token = jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    User.findByPk.mockResolvedValue({
      id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1,
    });

    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(1);
  });

  it('401 when no Authorization header', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
  });

  it('401 when token is expired', async () => {
    const token = jwt.sign({ id: 1 }, process.env.JWT_ACCESS_SECRET, { expiresIn: '-1s' });
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('401 when user not found in DB', async () => {
    const token = jwt.sign({ id: 99, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    User.findByPk.mockResolvedValue(null);
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('401 when user is_active is false', async () => {
    const token = jwt.sign({ id: 2, role: 'admin' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    User.findByPk.mockResolvedValue({
      id: 2, name: 'Inactive', role: 'admin', is_active: false, shop_id: 1,
    });
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});
