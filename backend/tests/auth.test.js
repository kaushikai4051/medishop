process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_EXPIRES = '15m';
process.env.JWT_REFRESH_EXPIRES = '7d';

const request = require('supertest');
const jwt = require('jsonwebtoken');

// Mock models before requiring app
jest.mock('../models', () => {
  const mockUser = {
    id: 1,
    name: 'Test Admin',
    email: 'admin@test.com',
    role: 'admin',
    shop_id: 1,
    is_active: true,
    refresh_token: null,
    reset_password_token: null,
    reset_password_expires: null,
    validatePassword: jest.fn(),
    update: jest.fn().mockResolvedValue(true),
  };

  const mockShop = { id: 1, name: 'Test Shop' };

  return {
    User: {
      findOne: jest.fn(),
      findByPk: jest.fn(),
      create: jest.fn().mockResolvedValue({ ...mockUser }),
    },
    Shop: {
      create: jest.fn().mockResolvedValue(mockShop),
    },
    Setting: {
      bulkCreate: jest.fn().mockResolvedValue([]),
    },
    sequelize: {
      transaction: jest.fn().mockImplementation(() =>
        Promise.resolve({
          commit: jest.fn().mockResolvedValue(true),
          rollback: jest.fn().mockResolvedValue(true),
        })
      ),
      authenticate: jest.fn().mockResolvedValue(true),
    },
  };
});

jest.mock('../services/emailService', () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
}));

// Load app after mocks
let app;
beforeAll(() => {
  // Isolate app from server.js — build it inline
  const express = require('express');
  const cookieParser = require('cookie-parser');
  const cors = require('cors');
  const errorHandler = require('../middleware/errorHandler');
  const authenticate = require('../middleware/authenticate');

  app = express();
  app.use(cors({ origin: '*', credentials: true }));
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use(errorHandler);
});

const { User, Shop, Setting, sequelize } = require('../models');

const makeAccessToken = (payload = { id: 1, role: 'admin' }) =>
  jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

const makeRefreshToken = (payload = { id: 1 }) =>
  jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

beforeEach(() => jest.clearAllMocks());

// ──────────────────────────────────────────────
// POST /api/auth/register
// ──────────────────────────────────────────────
describe('POST /api/auth/register', () => {
  it('201 + accessToken + cookie on success', async () => {
    User.findOne.mockResolvedValue(null);
    const createdUser = {
      id: 1, name: 'Admin', email: 'a@b.com', role: 'admin',
      update: jest.fn().mockResolvedValue(true),
    };
    User.create.mockResolvedValue(createdUser);

    const res = await request(app).post('/api/auth/register').send({
      shopName: 'TestShop', name: 'Admin', email: 'a@b.com', password: 'pass123',
    });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body.user.email).toBe('a@b.com');
  });

  it('400 when required fields missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Only' });
    expect(res.status).toBe(400);
  });

  it('409 when email already registered', async () => {
    User.findOne.mockResolvedValue({ id: 99 });
    const res = await request(app).post('/api/auth/register').send({
      shopName: 'S', name: 'N', email: 'dup@x.com', password: 'pass123',
    });
    expect(res.status).toBe(409);
  });
});

// ──────────────────────────────────────────────
// POST /api/auth/login
// ──────────────────────────────────────────────
describe('POST /api/auth/login', () => {
  it('200 + accessToken on success', async () => {
    const mockUser = {
      id: 1, name: 'Admin', email: 'a@b.com', role: 'admin',
      validatePassword: jest.fn().mockResolvedValue(true),
      update: jest.fn().mockResolvedValue(true),
    };
    User.findOne.mockResolvedValue(mockUser);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.com', password: 'correct' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
  });

  it('401 on wrong password', async () => {
    const mockUser = {
      id: 1, validatePassword: jest.fn().mockResolvedValue(false),
      update: jest.fn(),
    };
    User.findOne.mockResolvedValue(mockUser);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.com', password: 'wrong' });

    expect(res.status).toBe(401);
  });

  it('401 on unknown email', async () => {
    User.findOne.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nope@x.com', password: 'pass' });

    expect(res.status).toBe(401);
  });

  it('400 when fields missing', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});

// ──────────────────────────────────────────────
// POST /api/auth/logout
// ──────────────────────────────────────────────
describe('POST /api/auth/logout', () => {
  it('200 and clears refresh cookie', async () => {
    User.findOne.mockResolvedValue({
      update: jest.fn().mockResolvedValue(true),
    });

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', 'refreshToken=sometoken');

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Logged out');
  });
});

// ──────────────────────────────────────────────
// POST /api/auth/refresh
// ──────────────────────────────────────────────
describe('POST /api/auth/refresh', () => {
  it('200 + new accessToken with valid cookie', async () => {
    const refreshToken = makeRefreshToken({ id: 1 });
    User.findOne.mockResolvedValue({
      id: 1, name: 'A', email: 'a@b.com', role: 'admin',
      refresh_token: refreshToken,
    });

    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refreshToken=${refreshToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
  });

  it('401 with no cookie', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('401 with invalid token', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', 'refreshToken=badtoken');
    expect(res.status).toBe(401);
  });
});

// ──────────────────────────────────────────────
// GET /api/auth/me
// ──────────────────────────────────────────────
describe('GET /api/auth/me', () => {
  it('200 with valid Bearer token', async () => {
    const token = makeAccessToken({ id: 1, role: 'admin' });
    User.findByPk.mockResolvedValue({
      id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1,
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });

  it('401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

// ──────────────────────────────────────────────
// PUT /api/auth/me/password
// ──────────────────────────────────────────────
describe('PUT /api/auth/me/password', () => {
  it('200 on successful password change', async () => {
    const token = makeAccessToken({ id: 1, role: 'admin' });
    const mockUser = {
      id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1,
      validatePassword: jest.fn().mockResolvedValue(true),
      update: jest.fn().mockResolvedValue(true),
    };
    User.findByPk.mockResolvedValue(mockUser);

    const res = await request(app)
      .put('/api/auth/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'old123', newPassword: 'new456' });

    expect(res.status).toBe(200);
  });

  it('400 on wrong current password', async () => {
    const token = makeAccessToken({ id: 1, role: 'admin' });
    const mockUser = {
      id: 1, name: 'A', email: 'a@b.com', role: 'admin', is_active: true, shop_id: 1,
      validatePassword: jest.fn().mockResolvedValue(false),
      update: jest.fn(),
    };
    User.findByPk.mockResolvedValue(mockUser);

    const res = await request(app)
      .put('/api/auth/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'wrongold', newPassword: 'new456' });

    expect(res.status).toBe(400);
  });
});

// ──────────────────────────────────────────────
// POST /api/auth/forgot-password
// ──────────────────────────────────────────────
describe('POST /api/auth/forgot-password', () => {
  it('always 200 (no email enumeration)', async () => {
    User.findOne.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@x.com' });
    expect(res.status).toBe(200);
  });

  it('200 even when user exists', async () => {
    User.findOne.mockResolvedValue({
      email: 'real@x.com', name: 'R', is_active: true,
      update: jest.fn().mockResolvedValue(true),
    });
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'real@x.com' });
    expect(res.status).toBe(200);
  });
});

// ──────────────────────────────────────────────
// POST /api/auth/reset-password/:token
// ──────────────────────────────────────────────
describe('POST /api/auth/reset-password/:token', () => {
  it('200 on valid token + password', async () => {
    User.findOne.mockResolvedValue({
      reset_password_expires: new Date(Date.now() + 60000),
      update: jest.fn().mockResolvedValue(true),
    });
    const res = await request(app)
      .post('/api/auth/reset-password/validtoken123')
      .send({ password: 'newpass1' });
    expect(res.status).toBe(200);
  });

  it('400 when token is expired', async () => {
    User.findOne.mockResolvedValue({
      reset_password_expires: new Date(Date.now() - 1000),
    });
    const res = await request(app)
      .post('/api/auth/reset-password/expiredtoken')
      .send({ password: 'newpass1' });
    expect(res.status).toBe(400);
  });

  it('400 when password too short', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password/tok')
      .send({ password: 'ab' });
    expect(res.status).toBe(400);
  });
});
