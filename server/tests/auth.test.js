const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const env = require('../src/config/env');
const User = require('../src/models/User');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Auth & Users API', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    delete process.env.ENABLE_TEST_RATE_LIMIT;
    delete process.env.LOGIN_RATE_LIMIT_MAX;
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  const validUser = {
    name: 'Alice Student',
    email: 'alice@example.com',
    password: 'StrongPassword123!',
  };

  describe('POST /api/auth/register', () => {
    it('creates a user with a hashed password and returns a JWT without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '  Alice Student  ',
        email: '  Alice@Example.com  ',
        password: validUser.password,
        isAdmin: true,
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: validUser.name,
        email: validUser.email,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.isAdmin).toBeUndefined();
      expect(res.body.user.role).toBeUndefined();

      const stored = await User.findOne({ email: validUser.email }).select('+passwordHash');
      expect(stored).not.toBeNull();
      expect(stored.passwordHash).not.toBe(validUser.password);
    });

    it('returns 409 when registering with an existing email (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send(validUser);

      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...validUser, email: 'ALICE@Example.com' });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already registered/i);
    });

    it('returns 400 for invalid registration fields including password > 72 chars', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(3);

      const tooLongRes = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          password: 'a'.repeat(73),
        });

      expect(tooLongRes.status).toBe(400);
      expect(tooLongRes.body.errors[0].field).toBe('password');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validUser);
    });

    it('logs in with mixed-case padded email and omits passwordHash', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  ALICE@Example.COM  ',
        password: validUser.password,
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(validUser.email);
      expect(res.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.decode(res.body.token, { complete: true });
      expect(decoded.header.alg).toBe('HS256');
      expect(decoded.payload.exp).toEqual(expect.any(Number));
    });

    it('returns 401 for an incorrect password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: validUser.email,
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('returns 401 for an unregistered email and executes dummy bcrypt compare', async () => {
      const compareSpy = jest.spyOn(bcrypt, 'compare');

      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: validUser.password,
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
      expect(compareSpy).toHaveBeenCalledTimes(1);
    });

    it('enforces login rate limit with 429 { message } when enabled', async () => {
      process.env.ENABLE_TEST_RATE_LIMIT = 'true';
      process.env.LOGIN_RATE_LIMIT_MAX = '3';

      for (let i = 0; i < 3; i += 1) {
        const res = await request(app).post('/api/auth/login').send({
          email: validUser.email,
          password: 'WrongPassword123!',
        });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(app).post('/api/auth/login').send({
        email: validUser.email,
        password: validUser.password,
      });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body).toEqual({
        message: 'Too many login attempts. Please try again later.',
      });
    });
  });

  describe('GET /api/users/me', () => {
    it('returns the authenticated user profile when a valid Bearer token is sent', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token } = registerRes.body;

      const res = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: validUser.name,
        email: validUser.email,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('returns 401 when the Authorization header is missing or malformed', async () => {
      const noHeaderRes = await request(app).get('/api/users/me');
      expect(noHeaderRes.status).toBe(401);

      const badSchemeRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Basic abcdef');
      expect(badSchemeRes.status).toBe(401);
    });

    it('returns 401 for expired, tampered, or non-HS256 JWTs', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token } = registerRes.body;

      // Tamper the signature
      const parts = token.split('.');
      const lastChar = parts[2].slice(-1);
      const tamperedChar = lastChar === 'a' ? 'b' : 'a';
      const tamperedToken = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}${tamperedChar}`;

      const tamperedRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${tamperedToken}`);
      expect(tamperedRes.status).toBe(401);

      // Unsigned alg=none token must be rejected
      const unsignedHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
        'base64url'
      );
      const unsignedPayload = Buffer.from(
        JSON.stringify({ sub: registerRes.body.user._id })
      ).toString('base64url');
      const noneRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${unsignedHeader}.${unsignedPayload}.`);
      expect(noneRes.status).toBe(401);

      // Expired JWT
      const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: '-10s',
      });
      const expiredRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.message).toMatch(/expired/i);
    });

    it('returns 401 when the user in a valid JWT no longer exists', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token, user } = registerRes.body;

      await User.findByIdAndDelete(user._id);

      const res = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/no longer exists/i);
    });
  });
});
