const { Job } = require('../models/Job');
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

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .select('-description')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit)
      .lean(),
    Job.countDocuments(filter),
  ]);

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
  res.status(200).json({ job });
}

module.exports = {
  COMPANY_SIZE_RANGES,
  listJobs,
  getJobById,
};
