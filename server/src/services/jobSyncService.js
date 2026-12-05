const env = require('../config/env');
const crustdataClient = require('./crustdataClient');
const { Job } = require('../models/Job');
const { SyncLog } = require('../models/SyncLog');

let syncInFlight = false;

// Whole-word boundary check prevents matching "internal", "international", "internet", etc.
const INTERN_TITLE_REGEX = /\b(intern|internship|interns|co-op)\b/i;

const CREDITS_PER_JOB_RESULT = 0.03;

const SYNC_JOB_FIELDS = [
  'crustdata_job_id',
  'job_details.title',
  'job_details.category',
  'job_details.url',
  'job_details.workplace_type',
  'job_details.employment_type',
  'job_details.source',
  'location.raw',
  'location.city',
  'location.state',
  'location.country',
  'company.basic_info.crustdata_company_id',
  'company.basic_info.name',
  'company.basic_info.primary_domain',
  'company.basic_info.website',
  'company.basic_info.industries',
  'company.headcount.total',
  'company.headcount.range',
  'content.description',
  'metadata.date_added',
];

/**
 * Checks whether a Crustdata job record is an internship eligible for the target country
 * using structured employment_type / whole-word title matching and country matching.
 */
function isInternshipListing(rawJob, { country = env.SYNC_COUNTRY } = {}) {
  if (!rawJob || !rawJob.crustdata_job_id) {
    return false;
  }

  const employmentType = (rawJob.job_details?.employment_type || '').trim().toLowerCase();
  const title = (rawJob.job_details?.title || '').trim();
  const companyName = (rawJob.company?.basic_info?.name || '').trim();

  if (!title || !companyName) {
    return false;
  }

  const isIntern = employmentType === 'intern' || INTERN_TITLE_REGEX.test(title);
  if (!isIntern) {
    return false;
  }

  if (country) {
    const target = country.trim().toLowerCase();
    const jobCountry = (rawJob.location?.country || '').trim().toLowerCase();
    const rawLoc = (rawJob.location?.raw || '').trim().toLowerCase();
    const matchesCountry =
      jobCountry === target || (!jobCountry && rawLoc.includes(target));
    if (!matchesCountry) {
      return false;
    }
  }

  return true;
}

/**
 * Normalizes a Crustdata /job/search item into our MongoDB Job document shape.
 */
function mapCrustdataJobToDoc(rawJob, seenAt = new Date()) {
  const details = rawJob.job_details || {};
  const companyBasic = rawJob.company?.basic_info || {};
  const companyHeadcount = rawJob.company?.headcount || {};
  const loc = rawJob.location || {};
  const metadata = rawJob.metadata || {};

  const fallbackLocation = [loc.city, loc.state, loc.country].filter(Boolean).join(', ');
  const postedAt = metadata.date_added ? new Date(metadata.date_added) : null;

  return {
    crustdataJobId: String(rawJob.crustdata_job_id),
    title: (details.title || '').trim(),
    category: (details.category || '').trim(),
    url: (details.url || '').trim(),
    workplaceType: (details.workplace_type || '').trim(),
    employmentType: (details.employment_type || '').trim(),
    source: (details.source || '').trim(),
    description: (rawJob.content?.description || '').trim(),
    companyId: companyBasic.crustdata_company_id ?? null,
    companyName: (companyBasic.name || '').trim(),
    companyDomain: (companyBasic.primary_domain || '').trim().toLowerCase(),
    companyWebsite: (companyBasic.website || '').trim(),
    companyHeadcountRange: (companyHeadcount.range || '').trim(),
    companyHeadcountTotal: companyHeadcount.total ?? null,
    companyIndustries: Array.isArray(companyBasic.industries) ? companyBasic.industries : [],
    location: (loc.raw || fallbackLocation).trim(),
    locationCity: (loc.city || '').trim(),
    locationState: (loc.state || '').trim(),
    locationCountry: (loc.country || '').trim(),
    postedAt: postedAt && !Number.isNaN(postedAt.getTime()) ? postedAt : null,
    lastSeenAt: seenAt,
    status: 'open',
  };
}

/**
 * Builds the POST /job/search filter query for recent internship listings in the target country/categories.
 */
function buildInternshipFilters(
  lookbackDays = env.SYNC_LOOKBACK_DAYS,
  country = env.SYNC_COUNTRY,
  categories = env.SYNC_CATEGORIES
) {
  const sinceDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const sinceDateStr = sinceDate.toISOString().slice(0, 10);

  const conditions = [
    { field: 'metadata.date_added', type: '=>', value: sinceDateStr },
    {
      op: 'or',
      conditions: [
        { field: 'job_details.employment_type', type: '=', value: 'intern' },
        { field: 'job_details.title', type: '[.]', value: 'intern' },
        { field: 'job_details.title', type: '[.]', value: 'internship' },
        { field: 'job_details.title', type: '[.]', value: 'co-op' },
      ],
    },
  ];

  if (country && country.trim()) {
    conditions.push({
      field: 'location.country',
      type: '=',
      value: country.trim(),
    });
  }

  if (Array.isArray(categories) && categories.length > 0) {
    conditions.push({
      field: 'job_details.category',
      type: 'in',
      value: categories,
    });
  }

  return {
    op: 'and',
    conditions,
  };
}

/**
 * Marks open jobs not seen within `staleDays` as closed.
 */
async function closeStaleJobs(staleDays = env.SYNC_STALE_DAYS, now = new Date()) {
  const cutoff = new Date(now.getTime() - staleDays * 24 * 60 * 60 * 1000);
  const result = await Job.updateMany(
    { status: 'open', lastSeenAt: { $lt: cutoff } },
    { $set: { status: 'closed' } }
  );
  return result.modifiedCount || 0;
}

/**
 * Fetches internship listings from Crustdata POST /job/search within a strict
 * credit budget (maxRequests & maxResults) and upserts them into MongoDB.
 */
async function syncInternshipJobs({
  maxRequests = env.SYNC_MAX_REQUESTS,
  pageSize = env.SYNC_PAGE_SIZE,
  maxResults = maxRequests * pageSize,
  lookbackDays = env.SYNC_LOOKBACK_DAYS,
  staleDays = env.SYNC_STALE_DAYS,
  country = env.SYNC_COUNTRY,
  categories = env.SYNC_CATEGORIES,
  closeStale = true,
} = {}) {
  const startedAt = new Date();
  const filters = buildInternshipFilters(lookbackDays, country, categories);

  let cursor = undefined;
  let requestsMade = 0;
  let resultsFetched = 0;
  let matchedCount = 0;
  let filteredOutCount = 0;
  let upsertedCount = 0;
  let modifiedCount = 0;

  while (requestsMade < maxRequests && resultsFetched < maxResults) {
    const remainingBudget = maxResults - resultsFetched;
    const limit = Math.min(pageSize, remainingBudget);

    const body = {
      filters,
      fields: SYNC_JOB_FIELDS,
      sorts: [{ field: 'metadata.date_added', order: 'desc' }],
      limit,
      ...(cursor ? { cursor } : {}),
    };

    const response = await crustdataClient.post('/job/search', body);
    requestsMade += 1;

    const listings = Array.isArray(response?.job_listings) ? response.job_listings : [];
    resultsFetched += listings.length;

    if (listings.length === 0) {
      break;
    }

    const docs = [];
    for (const rawJob of listings) {
      if (isInternshipListing(rawJob, { country })) {
        matchedCount += 1;
        docs.push(mapCrustdataJobToDoc(rawJob, startedAt));
      } else {
        filteredOutCount += 1;
      }
    }

    if (docs.length > 0) {
      const bulkOps = docs.map((doc) => ({
        updateOne: {
          filter: { crustdataJobId: doc.crustdataJobId },
          update: { $set: doc },
          upsert: true,
        },
      }));

      const bulkResult = await Job.bulkWrite(bulkOps, { ordered: false });
      upsertedCount += bulkResult.upsertedCount || 0;
      modifiedCount += bulkResult.modifiedCount || 0;
    }

    cursor = response?.next_cursor || null;
    if (!cursor) {
      break;
    }
  }

  const closedStaleCount = closeStale ? await closeStaleJobs(staleDays, startedAt) : 0;

  return {
    requestsMade,
    resultsFetched,
    estimatedCredits: Number((resultsFetched * CREDITS_PER_JOB_RESULT).toFixed(4)),
    matchedCount,
    filteredOutCount,
    upsertedCount,
    modifiedCount,
    closedStaleCount,
    durationMs: Date.now() - startedAt.getTime(),
  };
}

/**
 * Executes syncInternshipJobs with an overlap guard and persists a SyncLog audit record.
 */
async function runLoggedJobSync({ trigger = 'manual', ...syncOptions } = {}) {
  if (syncInFlight) {
    return { skipped: true, reason: 'Sync already in progress' };
  }

  syncInFlight = true;
  const startedAt = new Date();
  const logDoc = await SyncLog.create({
    trigger,
    status: 'running',
    startedAt,
  });

  try {
    const summary = await syncInternshipJobs({ closeStale: true, ...syncOptions });
    const finishedAt = new Date();

    await SyncLog.findByIdAndUpdate(logDoc._id, {
      $set: {
        status: 'success',
        finishedAt,
        ...summary,
      },
    });

    return {
      skipped: false,
      logId: logDoc._id.toString(),
      ...summary,
    };
  } catch (err) {
    const finishedAt = new Date();
    await SyncLog.findByIdAndUpdate(logDoc._id, {
      $set: {
        status: 'failed',
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        errorMessage: err.message || 'Unknown sync error',
      },
    });
    throw err;
  } finally {
    syncInFlight = false;
  }
}

module.exports = {
  INTERN_TITLE_REGEX,
  CREDITS_PER_JOB_RESULT,
  SYNC_JOB_FIELDS,
  isInternshipListing,
  mapCrustdataJobToDoc,
  buildInternshipFilters,
  closeStaleJobs,
  syncInternshipJobs,
  runLoggedJobSync,
};
