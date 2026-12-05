const env = require('../config/env');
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

const TOKEN_SYNONYMS = {
  swe: ['swe', 'software', 'developer'],
  fe: ['fe', 'frontend', 'front-end'],
  be: ['be', 'backend', 'back-end'],
  fs: ['fs', 'full stack', 'fullstack'],
  ml: ['ml', 'machine learning'],
  ai: ['ai', 'artificial intelligence', 'genai'],
  ds: ['ds', 'data science', 'data scientist'],
  pm: ['pm', 'product manager', 'product management'],
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTokenMatchCondition(token) {
  const normalized = token.toLowerCase();
  const terms = TOKEN_SYNONYMS[normalized] || [token];
  const regexes = terms.map((term) => new RegExp(escapeRegex(term), 'i'));

  return {
    $or: regexes.flatMap((regex) => [
      { title: regex },
      { companyName: regex },
      { category: regex },
    ]),
  };
}

function buildExcerpt(rawDescription, maxLen = 175) {
  if (!rawDescription || typeof rawDescription !== 'string') return '';
  const cleaned = rawDescription
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x[0-9a-f]+;/gi, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/&(nbsp|amp|lt|gt|quot|apos);/gi, (_m, ent) => {
      const map = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
      return map[ent.toLowerCase()] || ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
}

/**
 * GET /api/jobs
 * Queries locally synced internships in MongoDB (never calls Crustdata directly).
 */
async function listJobs(req, res) {
  const {
    q,
    location,
    country = env.SYNC_COUNTRY,
    workplaceType,
    companySize,
    days,
    status = 'open',
    sort = 'newest',
    page = 1,
    limit = 20,
  } = req.query;

  const baseFilter = {};

  if (status !== 'all') {
    baseFilter.status = status;
  }

  if (country && country.toLowerCase() !== 'all') {
    baseFilter.locationCountry = new RegExp(`^${escapeRegex(country)}$`, 'i');
  }

  if (q) {
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length > 0) {
      baseFilter.$and = tokens.map(buildTokenMatchCondition);
    }
  }

  if (location) {
    baseFilter.location = { $regex: escapeRegex(location), $options: 'i' };
  }

  const filter = { ...baseFilter };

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

  const nowMs = Date.now();
  const [rawJobs, total, workplaceAgg, headcountAgg, day1Count, day7Count, day14Count, day30Count] =
    await Promise.all([
      Job.find(filter)
        .sort(sortOrder)
        .skip(skip)
        .limit(limit)
        .lean(),
      Job.countDocuments(filter),
      Job.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$workplaceType', count: { $sum: 1 } } },
      ]),
      Job.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$companyHeadcountRange', count: { $sum: 1 } } },
      ]),
      Job.countDocuments({ ...baseFilter, postedAt: { $gte: new Date(nowMs - 1 * 86400000) } }),
      Job.countDocuments({ ...baseFilter, postedAt: { $gte: new Date(nowMs - 7 * 86400000) } }),
      Job.countDocuments({ ...baseFilter, postedAt: { $gte: new Date(nowMs - 14 * 86400000) } }),
      Job.countDocuments({ ...baseFilter, postedAt: { $gte: new Date(nowMs - 30 * 86400000) } }),
    ]);

  const workplaceFacets = {};
  workplaceAgg.forEach((row) => {
    if (row._id) workplaceFacets[row._id] = row.count;
  });

  const headcountCounts = {};
  headcountAgg.forEach((row) => {
    if (row._id) headcountCounts[row._id] = row.count;
  });

  const companySizeFacets = {
    startup: COMPANY_SIZE_RANGES.startup.reduce((sum, r) => sum + (headcountCounts[r] || 0), 0),
    mid: COMPANY_SIZE_RANGES.mid.reduce((sum, r) => sum + (headcountCounts[r] || 0), 0),
    enterprise: COMPANY_SIZE_RANGES.enterprise.reduce((sum, r) => sum + (headcountCounts[r] || 0), 0),
  };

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
  const jobs = rawJobs.map(({ description, ...rest }) => ({
    ...rest,
    excerpt: buildExcerpt(description),
    isSaved: savedSet.has(rest._id.toString()),
  }));

  res.status(200).json({
    jobs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    facets: {
      workplaceType: workplaceFacets,
      companySize: companySizeFacets,
      days: {
        1: day1Count,
        7: day7Count,
        14: day14Count,
        30: day30Count,
      },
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
