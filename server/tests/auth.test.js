const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const User = require('../src/models/User');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Auth & Users API', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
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
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: validUser.name,
        email: validUser.email,
      });
      expect(res.body.user.passwordHash).toBeUndefined();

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

    it('returns 400 with field errors for invalid registration data', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validUser);
    });

    it('logs in with valid credentials and omits passwordHash', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: validUser.email,
        password: validUser.password,
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(validUser.email);
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('returns 401 for an incorrect password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: validUser.email,
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('returns 401 for an unregistered email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: validUser.password,
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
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

    it('returns 401 for an invalid or expired JWT', async () => {
      const invalidRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer not.a.valid.jwt');
      expect(invalidRes.status).toBe(401);

      const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, env.JWT_SECRET, {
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
