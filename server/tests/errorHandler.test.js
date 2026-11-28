const { z } = require('zod');

describe('Central errorHandler middleware', () => {
  function createMockRes() {
    return {
      statusCode: 0,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
  }

  afterEach(() => {
    jest.resetModules();
    process.env.NODE_ENV = 'test';
  });

  it('maps CastError to 400', () => {
    const { errorHandler } = require('../src/middleware/errorHandler');
    const err = Object.assign(new Error('Cast failed'), {
      name: 'CastError',
      path: 'id',
    });
    const res = createMockRes();

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ message: 'Invalid id' });
  });

  it('maps Mongoose ValidationError to 400 with field errors', () => {
    const { errorHandler } = require('../src/middleware/errorHandler');
    const err = Object.assign(new Error('Validation failed'), {
      name: 'ValidationError',
      errors: {
        role: { path: 'role', message: 'Role is required' },
      },
    });
    const res = createMockRes();

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      message: 'Validation failed',
      errors: [{ field: 'role', message: 'Role is required' }],
    });
  });

  it('maps Mongo duplicate key error (11000) to 409', () => {
    const { errorHandler } = require('../src/middleware/errorHandler');
    const err = Object.assign(new Error('Duplicate key'), {
      code: 11000,
      keyValue: { email: 'alice@example.com' },
    });
    const res = createMockRes();

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      message: 'Duplicate value for email',
      errors: [{ field: 'email', message: 'email is already in use' }],
    });
  });

  it('maps JsonWebTokenError and TokenExpiredError to 401', () => {
    const { errorHandler } = require('../src/middleware/errorHandler');

    const jwtRes = createMockRes();
    errorHandler(
      Object.assign(new Error('jwt malformed'), { name: 'JsonWebTokenError' }),
      {},
      jwtRes,
      () => {}
    );
    expect(jwtRes.statusCode).toBe(401);
    expect(jwtRes.body).toEqual({ message: 'Invalid authentication token' });

    const expRes = createMockRes();
    errorHandler(
      Object.assign(new Error('jwt expired'), { name: 'TokenExpiredError' }),
      {},
      expRes,
      () => {}
    );
    expect(expRes.statusCode).toBe(401);
    expect(expRes.body).toEqual({ message: 'Authentication token expired' });
  });

  it('maps ZodError to 400 with field errors', () => {
    const { errorHandler } = require('../src/middleware/errorHandler');
    let zodErr;
    try {
      z.object({ email: z.string().email() }).parse({ email: 'bad' });
    } catch (e) {
      zodErr = e;
    }
    const res = createMockRes();

    errorHandler(zodErr, {}, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors).toEqual([{ field: 'email', message: 'Invalid email' }]);
  });

  it('returns 500 without stack trace or internal details in production', () => {
    jest.resetModules();
    process.env.NODE_ENV = 'production';
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { errorHandler } = require('../src/middleware/errorHandler');
    const res = createMockRes();

    errorHandler(new Error('Sensitive DB crash info'), {}, res, () => {});

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ message: 'Internal server error' });
    expect(res.body.stack).toBeUndefined();
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    consoleSpy.mockRestore();
  });
});
