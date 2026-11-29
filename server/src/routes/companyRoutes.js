const express = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  crustdataAutocompleteLimiter,
  crustdataProxyLimiter,
} = require('../middleware/rateLimiters');
const asyncHandler = require('../utils/asyncHandler');
const { autocomplete, enrich, jobs, people } = require('../controllers/companyController');

const router = express.Router();

const autocompleteQuerySchema = z.object({
  q: z
    .string({ required_error: 'Query parameter q is required' })
    .trim()
    .min(2, 'Query must be at least 2 characters')
    .max(80, 'Query cannot exceed 80 characters'),
  limit: z.coerce.number().int().min(1).max(20).optional().default(8),
});

const enrichQuerySchema = z
  .object({
    domain: z.string().trim().max(120).optional(),
    name: z.string().trim().max(120).optional(),
  })
  .refine((data) => Boolean(data.domain || data.name), {
    message: 'Either domain or name query parameter is required',
  });

const jobsQuerySchema = z
  .object({
    companyId: z.coerce.number().int().positive().optional(),
    domain: z.string().trim().max(120).optional(),
    companyName: z.string().trim().max(120).optional(),
    role: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(25).optional().default(10),
  })
  .refine((data) => Boolean(data.companyId || data.domain || data.companyName), {
    message: 'At least one of companyId, domain, or companyName is required',
  });

const peopleQuerySchema = z
  .object({
    companyId: z.coerce.number().int().positive().optional(),
    domain: z.string().trim().max(120).optional(),
    companyName: z.string().trim().max(120).optional(),
    title: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(20).optional().default(10),
  })
  .refine((data) => Boolean(data.companyId || data.domain || data.companyName), {
    message: 'At least one of companyId, domain, or companyName is required',
  });

// Authenticate first so rate limiters can key cleanly per logged-in user
router.use(requireAuth);

router.get(
  '/autocomplete',
  crustdataAutocompleteLimiter,
  validate({ query: autocompleteQuerySchema }),
  asyncHandler(autocomplete)
);

router.get(
  '/enrich',
  crustdataProxyLimiter,
  validate({ query: enrichQuerySchema }),
  asyncHandler(enrich)
);

router.get(
  '/jobs',
  crustdataProxyLimiter,
  validate({ query: jobsQuerySchema }),
  asyncHandler(jobs)
);

router.get(
  '/people',
  crustdataProxyLimiter,
  validate({ query: peopleQuerySchema }),
  asyncHandler(people)
);

module.exports = router;
