const rateLimit = require('express-rate-limit');
const env = require('../config/env');

/**
 * Rate limiter for POST /api/auth/login.
 * Defaults to 10 attempts per 15 minutes per IP, and is disabled in tests
 * unless ENABLE_TEST_RATE_LIMIT='true' is explicitly set.
 */
const loginRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: () => {
    const override = Number(process.env.LOGIN_RATE_LIMIT_MAX);
    return Number.isInteger(override) && override > 0 ? override : env.LOGIN_RATE_LIMIT_MAX;
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () =>
    (process.env.NODE_ENV === 'test' || env.NODE_ENV === 'test') &&
    process.env.ENABLE_TEST_RATE_LIMIT !== 'true',
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many login attempts. Please try again later.',
    });
  },
});

module.exports = { loginRateLimiter };
