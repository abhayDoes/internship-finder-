const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { APPLICATION_STATUSES } = require('../models/Application');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const {
  listApplications,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
  reorderApplications,
  addContact,
  removeContact,
} = require('../controllers/applicationController');

const router = express.Router();

const objectIdString = (label = 'ID') =>
  z.string().refine((val) => mongoose.isValidObjectId(val), {
    message: `Invalid ${label}`,
  });

function isValidHttpUrl(value) {
  if (value === '') return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalHttpUrl = (maxLen = 500) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine(isValidHttpUrl, {
      message: 'Must be a valid http:// or https:// URL',
    });

const optionalEmail = z
  .string()
  .trim()
  .max(160)
  .refine((val) => val === '' || z.string().email().safeParse(val).success, {
    message: 'Invalid contact email address',
  });

const statusEnum = z.enum(APPLICATION_STATUSES);

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required').max(120),
  title: z.string().trim().max(120).optional().default(''),
  email: optionalEmail.optional().default(''),
  linkedinUrl: optionalHttpUrl(300).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

const createApplicationSchema = z.object({
  companyName: z
    .string({ required_error: 'Company name is required' })
    .trim()
    .min(1, 'Company name is required')
    .max(120),
  role: z
    .string({ required_error: 'Role is required' })
    .trim()
    .min(1, 'Role is required')
    .max(120),
  status: statusEnum.optional().default('Saved'),
  appliedDate: z
    .union([z.coerce.date(), z.literal(''), z.null()])
    .transform((val) => (val === '' ? null : val))
    .optional(),
  jobUrl: optionalHttpUrl(500).optional().default(''),
  notes: z.string().trim().max(5000).optional().default(''),
  order: z.number().int().min(0).optional(),
  contacts: z.array(contactSchema).optional(),
});

const updateApplicationSchema = createApplicationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const reorderSchema = z.object({
  items: z
    .array(
      z.object({
        id: objectIdString('application ID'),
        status: statusEnum,
        order: z.number().int().min(0),
      })
    )
    .min(1, 'At least one item is required'),
});

const listQuerySchema = z.object({
  status: statusEnum.optional(),
});

const idParamSchema = z.object({
  id: objectIdString('application ID'),
});

const contactParamsSchema = z.object({
  id: objectIdString('application ID'),
  contactId: objectIdString('contact ID'),
});

// Every applications route requires an authenticated user
router.use(requireAuth);

router.get('/', validate({ query: listQuerySchema }), asyncHandler(listApplications));

// Declared before /:id so "reorder" is never parsed as an ObjectId
router.patch('/reorder', validate(reorderSchema), asyncHandler(reorderApplications));

router.post('/', validate(createApplicationSchema), asyncHandler(createApplication));
router.get('/:id', validate({ params: idParamSchema }), asyncHandler(getApplication));
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateApplicationSchema }),
  asyncHandler(updateApplication)
);
router.delete('/:id', validate({ params: idParamSchema }), asyncHandler(deleteApplication));

router.post(
  '/:id/contacts',
  validate({ params: idParamSchema, body: contactSchema }),
  asyncHandler(addContact)
);
router.delete(
  '/:id/contacts/:contactId',
  validate({ params: contactParamsSchema }),
  asyncHandler(removeContact)
);

module.exports = router;
