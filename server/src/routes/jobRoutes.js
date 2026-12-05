const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { listJobs, getJobById, saveJobAsApplication } = require('../controllers/jobController');

const router = express.Router();

const COMPANY_SIZE_VALUES = [
  'startup',
  'mid',
  'enterprise',
  '1-10',
  '11-50',
  '51-200',
  '201-500',
  '501-1000',
  '1001-5000',
  '5001-10000',
  '10001+',
];

const listJobsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  country: z.string().trim().max(80).optional(),
  workplaceType: z.enum(['Remote', 'Hybrid', 'On-site']).optional(),
  companySize: z.enum(COMPANY_SIZE_VALUES).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  status: z.enum(['open', 'closed', 'all']).optional().default('open'),
  sort: z.enum(['newest', 'oldest', 'company', 'headcount']).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

const jobIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.isValidObjectId(val), {
    message: 'Invalid job ID',
  }),
});

router.use(requireAuth);

router.get('/', validate({ query: listJobsQuerySchema }), asyncHandler(listJobs));
router.get('/:id', validate({ params: jobIdParamSchema }), asyncHandler(getJobById));
router.post('/:id/save', validate({ params: jobIdParamSchema }), asyncHandler(saveJobAsApplication));

module.exports = router;
