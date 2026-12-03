const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');

const ALLOWED_UPDATE_FIELDS = [
  'companyName',
  'role',
  'status',
  'appliedDate',
  'jobUrl',
  'notes',
  'order',
  'contacts',
];

function pickAllowedFields(source, allowedKeys) {
  const result = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Fetches an application by ID scoped to the caller.
 * Returns 404 whether missing or owned by another user to prevent IDOR enumeration.
 */
async function findOwnedApplication(applicationId, userId) {
  const application = await Application.findOne({ _id: applicationId, userId });
  if (!application) {
    throw new AppError('Application not found', 404);
  }
  return application;
}

/**
 * GET /api/applications
 * Lists all applications owned by the authenticated user, sorted by column order.
 */
async function listApplications(req, res) {
  const filter = { userId: req.user._id };
  if (req.query.status) {
    filter.status = req.query.status;
  }

  const applications = await Application.find(filter).sort({ order: 1, createdAt: 1 });
  res.status(200).json({ applications });
}

/**
 * GET /api/applications/:id
 */
async function getApplication(req, res) {
  const application = await findOwnedApplication(req.params.id, req.user._id);
  res.status(200).json({ application });
}

/**
 * POST /api/applications
 * Creates an application scoped strictly to req.user._id.
 */
async function createApplication(req, res) {
  const data = {
    ...pickAllowedFields(req.body, ALLOWED_UPDATE_FIELDS),
    userId: req.user._id,
  };

  if (data.order === undefined) {
    const lastInColumn = await Application.findOne({
      userId: req.user._id,
      status: data.status || 'Saved',
    })
      .sort({ order: -1 })
      .select('order');

    data.order = lastInColumn ? lastInColumn.order + 1 : 0;
  }

  const application = await Application.create(data);
  res.status(201).json({ application });
}

/**
 * PATCH /api/applications/:id
 */
async function updateApplication(req, res) {
  const application = await findOwnedApplication(req.params.id, req.user._id);
  const safeUpdates = pickAllowedFields(req.body, ALLOWED_UPDATE_FIELDS);

  Object.assign(application, safeUpdates);
  await application.save();

  res.status(200).json({ application });
}

/**
 * DELETE /api/applications/:id
 */
async function deleteApplication(req, res) {
  const application = await findOwnedApplication(req.params.id, req.user._id);
  await application.deleteOne();

  res.status(200).json({ message: 'Application deleted' });
}

/**
 * PATCH /api/applications/reorder
 * Persists Kanban drag-and-drop status/order updates in a single batch.
 */
async function reorderApplications(req, res) {
  const { items } = req.body;
  const uniqueIds = [...new Set(items.map((item) => item.id))];

  const existingDocs = await Application.find({
    _id: { $in: uniqueIds },
    userId: req.user._id,
  }).select('_id');

  if (existingDocs.length !== uniqueIds.length) {
    throw new AppError('Application not found', 404);
  }

  const operations = items.map((item) => ({
    updateOne: {
      filter: { _id: item.id, userId: req.user._id },
      update: { $set: { status: item.status, order: item.order } },
    },
  }));

  await Application.bulkWrite(operations);

  const applications = await Application.find({ userId: req.user._id }).sort({
    order: 1,
    createdAt: 1,
  });

  res.status(200).json({ applications });
}

/**
 * POST /api/applications/:id/contacts
 * Adds a saved contact to an owned application.
 */
async function addContact(req, res) {
  const application = await findOwnedApplication(req.params.id, req.user._id);
  application.contacts.push(req.body);
  await application.save();

  const createdContact = application.contacts[application.contacts.length - 1];
  res.status(201).json({ application, contact: createdContact });
}

/**
 * DELETE /api/applications/:id/contacts/:contactId
 */
async function removeContact(req, res) {
  const application = await findOwnedApplication(req.params.id, req.user._id);
  const contact = application.contacts.id(req.params.contactId);

  if (!contact) {
    throw new AppError('Contact not found', 404);
  }

  contact.deleteOne();
  await application.save();

  res.status(200).json({ application });
}

module.exports = {
  listApplications,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
  reorderApplications,
  addContact,
  removeContact,
};
