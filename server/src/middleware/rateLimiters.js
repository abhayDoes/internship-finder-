const rateLimit = require('express-rate-limit');
const env = require('../config/env');

function shouldSkipInTest() {
  return (
    (process.env.NODE_ENV === 'test' || env.NODE_ENV === 'test') &&
    process.env.ENABLE_TEST_RATE_LIMIT !== 'true'
  );
}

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
  skip: shouldSkipInTest,
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many login attempts. Please try again later.',
    });
  },
});

/**
 * Per-user rate limiter for Crustdata enrich/jobs/people proxy routes.
 * Respects the plan's tightest endpoint limit (15 rpm on /company/enrich).
 * Must be registered after requireAuth so req.user is populated.
 */
const crustdataProxyLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: () => {
    const override = Number(process.env.CRUSTDATA_RATE_LIMIT_MAX);
    return Number.isInteger(override) && override > 0 ? override : 15;
  },
  keyGenerator: (req) => (req.user?._id ? `user:${req.user._id.toString()}` : req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipInTest,
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many company lookup requests. Please wait a minute and try again.',
    });
  },
});

/**
 * Per-user rate limiter for company name autocomplete (higher ceiling for typeahead).
 */
const crustdataAutocompleteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: () => {
    const override = Number(process.env.CRUSTDATA_AUTOCOMPLETE_LIMIT_MAX);
    return Number.isInteger(override) && override > 0 ? override : 60;
  },
  keyGenerator: (req) => (req.user?._id ? `user:${req.user._id.toString()}` : req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipInTest,
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many autocomplete requests. Please slow down briefly.',
    });
  },
});

module.exports = {
  loginRateLimiter,
  crustdataProxyLimiter,
  crustdataAutocompleteLimiter,
};
