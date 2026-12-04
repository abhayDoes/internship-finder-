const { Job } = require('../models/Job');
const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');

const COMPANY_SIZE_RANGES = {
  startup: ['1-10', '11-50', '51-200'],
  mid: ['201-500', '501-1000', '1001-5000'],
  enterprise: ['5001-10000', '10001+'],
};

const SORT_OPTIONS = {
  newest: { postedAt: -1, createdAt: -1 },
  oldest: { postedAt: 1, createdAt: 1 },
  company: { companyName: 1, postedAt: -1 },
  headcount: { companyHeadcountTotal: -1, postedAt: -1 },
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/jobs
 * Queries locally synced internships in MongoDB (never calls Crustdata directly).
 */
async function listJobs(req, res) {
  const {
    q,
    location,
    workplaceType,
    companySize,
    days,
    status = 'open',
    sort = 'newest',
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {};

  if (status !== 'all') {
    filter.status = status;
  }

  if (q) {
    filter.$text = { $search: q };
  }

  if (location) {
    filter.location = { $regex: escapeRegex(location), $options: 'i' };
  }

  if (workplaceType) {
    filter.workplaceType = workplaceType;
  }

  if (companySize) {
    const mappedRanges = COMPANY_SIZE_RANGES[companySize];
    filter.companyHeadcountRange = mappedRanges
      ? { $in: mappedRanges }
      : companySize;
  }

  if (days) {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    filter.postedAt = { $gte: cutoff };
  }

  const sortOrder = SORT_OPTIONS[sort] || SORT_OPTIONS.newest;
  const skip = (page - 1) * limit;

  const [rawJobs, total] = await Promise.all([
    Job.find(filter)
      .select('-description')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit)
      .lean(),
    Job.countDocuments(filter),
  ]);

  const jobIds = rawJobs.map((job) => job._id);
  const savedApps =
    jobIds.length > 0
      ? await Application.find({
          userId: req.user._id,
          sourceJobId: { $in: jobIds },
        })
          .select('sourceJobId')
          .lean()
      : [];

  const savedSet = new Set(savedApps.map((app) => app.sourceJobId.toString()));
  const jobs = rawJobs.map((job) => ({
    ...job,
    isSaved: savedSet.has(job._id.toString()),
  }));

  res.status(200).json({
    jobs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

/**
 * GET /api/jobs/:id
 * Returns full details (including description) for a single synced job.
 */
async function getJobById(req, res) {
  const job = await Job.findById(req.params.id).lean();
  if (!job) {
    throw new AppError('Job not found', 404);
  }

  const existingSaved = await Application.findOne({
    userId: req.user._id,
    sourceJobId: job._id,
  })
    .select('_id')
    .lean();

  res.status(200).json({
    job: {
      ...job,
      isSaved: Boolean(existingSaved),
    },
  });
}

/**
 * POST /api/jobs/:id/save
 * Creates an Application in status "Saved" for the authenticated user.
 * Prevents duplicate saves of the same job for the same user.
 */
async function saveJobAsApplication(req, res) {
  const job = await Job.findById(req.params.id).lean();
  if (!job) {
    throw new AppError('Job not found', 404);
  }

  const existing = await Application.findOne({
    userId: req.user._id,
    sourceJobId: job._id,
  });
  if (existing) {
    throw new AppError('Job is already saved to your board', 409);
  }

  const lastInSaved = await Application.findOne({
    userId: req.user._id,
    status: 'Saved',
  })
    .sort({ order: -1 })
    .select('order')
    .lean();

  const nextOrder = lastInSaved ? lastInSaved.order + 1 : 0;

  const application = await Application.create({
    userId: req.user._id,
    sourceJobId: job._id,
    companyName: job.companyName,
    role: job.title,
    status: 'Saved',
    jobUrl: job.url || '',
    notes: job.location ? `Location: ${job.location}` : '',
    order: nextOrder,
  });

  res.status(201).json({ application });
}

module.exports = {
  COMPANY_SIZE_RANGES,
  listJobs,
  getJobById,
  saveJobAsApplication,
};
