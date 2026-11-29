const crustdataClient = require('./crustdataClient');
const { CompanyCache } = require('../models/CompanyCache');
const AppError = require('../utils/AppError');

// Exclude plan-disabled/premium add-ons like technographics to avoid 403 fields_denied errors.
const ENRICH_SAFE_FIELDS = ['basic_info', 'headcount', 'funding', 'taxonomy', 'locations'];

const JOB_SEARCH_FIELDS = [
  'crustdata_job_id',
  'job_details.title',
  'job_details.category',
  'job_details.url',
  'job_details.workplace_type',
  'job_details.employment_type',
  'location.raw',
  'location.city',
  'location.country',
  'metadata.date_added',
];

const PERSON_SEARCH_FIELDS = [
  'basic_profile.name',
  'basic_profile.current_title',
  'basic_profile.headline',
  'basic_profile.location.raw',
  'basic_profile.profile_picture_permalink',
  'social_handles.professional_network_identifier.profile_url',
  'experience.employment_details.current',
];

function buildCompanyKey({ companyId, domain, companyName }) {
  if (companyId) return `id:${companyId}`;
  if (domain) return `domain:${domain.trim().toLowerCase()}`;
  return `name:${companyName.trim().toLowerCase()}`;
}

function normalizeEnrichedCompany(companyData, fallbackName = '', fallbackDomain = '') {
  const basic = companyData.basic_info || {};
  const headcount = companyData.headcount || {};
  const funding = companyData.funding || {};
  const taxonomy = companyData.taxonomy || {};
  const locations = companyData.locations || {};

  const industries =
    Array.isArray(basic.industries) && basic.industries.length > 0
      ? basic.industries
      : Array.isArray(taxonomy.categories)
        ? taxonomy.categories
        : [];

  return {
    crustdataCompanyId: companyData.crustdata_company_id ?? basic.crustdata_company_id ?? null,
    name: basic.name || fallbackName,
    domain: basic.primary_domain || fallbackDomain,
    website: basic.website || '',
    linkedinUrl: basic.professional_network_url || '',
    logoUrl: basic.logo_permalink || '',
    description: basic.description || '',
    companyType: basic.company_type || '',
    yearFounded: basic.year_founded ?? null,
    industries,
    headcount: {
      total: headcount.total ?? null,
      range: basic.employee_count_range || headcount.range || null,
      growthYoY: headcount.growth_percent?.yoy ?? null,
    },
    funding: {
      totalInvestmentUsd: funding.total_investment_usd ?? null,
      lastRoundAmountUsd: funding.last_round_amount_usd ?? null,
      lastRoundType: funding.last_round_type || null,
      lastFundraiseDate: funding.last_fundraise_date || null,
    },
    headquarters: locations.headquarters || null,
    // Gracefully empty when technographics is not enabled on the account plan
    techStack: companyData.technographics?.top_technologies || [],
  };
}

/**
 * Autocomplete company names via POST /company/search/autocomplete.
 */
async function autocompleteCompanies({ query, limit = 8 }) {
  const normalizedQuery = query.trim();
  const cacheKey = `q:${normalizedQuery.toLowerCase()}:l:${limit}`;

  const cached = await CompanyCache.getValidEntry('autocomplete', cacheKey);
  if (cached) {
    return { suggestions: cached.data, cached: true };
  }

  const response = await crustdataClient.post('/company/search/autocomplete', {
    field: 'basic_info.name',
    query: normalizedQuery,
    limit,
  });

  const rawSuggestions = Array.isArray(response?.suggestions) ? response.suggestions : [];
  const suggestions = rawSuggestions
    .map((item) => ({
      name: item.value || '',
      count: item.document_count ?? null,
    }))
    .filter((item) => item.name);

  await CompanyCache.upsertEntry('autocomplete', cacheKey, suggestions, normalizedQuery);
  return { suggestions, cached: false };
}

/**
 * Enrich a company by domain or name via POST /company/enrich (with 7-day MongoDB cache).
 */
async function enrichCompany({ domain, name }) {
  const cleanDomain = domain?.trim().toLowerCase() || '';
  const cleanName = name?.trim() || '';
  const cacheKey = cleanDomain ? `domain:${cleanDomain}` : `name:${cleanName.toLowerCase()}`;

  const cached = await CompanyCache.getValidEntry('enrich', cacheKey);
  if (cached) {
    return { company: cached.data, cached: true };
  }

  const body = cleanDomain
    ? { domains: [cleanDomain], fields: ENRICH_SAFE_FIELDS }
    : { names: [cleanName], fields: ENRICH_SAFE_FIELDS };

  const response = await crustdataClient.post('/company/enrich', body);
  const firstResult = Array.isArray(response) ? response[0] : null;
  const bestMatch = firstResult?.matches?.find((m) => m && m.company_data);

  if (!bestMatch?.company_data) {
    throw new AppError('No company profile found in Crustdata for that query.', 404);
  }

  const normalized = normalizeEnrichedCompany(bestMatch.company_data, cleanName, cleanDomain);
  await CompanyCache.upsertEntry('enrich', cacheKey, normalized, cleanDomain || cleanName);

  return { company: normalized, cached: false };
}

/**
 * Search indexed open job listings for a company via POST /job/search.
 */
async function searchCompanyJobs({ companyId, domain, companyName, role, limit = 10 }) {
  const cleanRole = role?.trim() || '';
  const baseKey = buildCompanyKey({ companyId, domain, companyName });
  const cacheKey = `${baseKey}:role:${cleanRole.toLowerCase()}:l:${limit}`;

  const cached = await CompanyCache.getValidEntry('jobs', cacheKey);
  if (cached) {
    return { ...cached.data, cached: true };
  }

  let companyCondition;
  if (companyId) {
    companyCondition = {
      field: 'company.basic_info.crustdata_company_id',
      type: '=',
      value: Number(companyId),
    };
  } else if (domain) {
    companyCondition = {
      field: 'company.basic_info.primary_domain',
      type: '=',
      value: domain.trim().toLowerCase(),
    };
  } else {
    companyCondition = {
      field: 'company.basic_info.name',
      type: '(.)',
      value: companyName.trim(),
    };
  }

  const filters = cleanRole
    ? {
        op: 'and',
        conditions: [
          companyCondition,
          { field: 'job_details.title', type: '(.)', value: cleanRole },
        ],
      }
    : companyCondition;

  const response = await crustdataClient.post('/job/search', {
    filters,
    fields: JOB_SEARCH_FIELDS,
    sorts: [{ field: 'metadata.date_added', order: 'desc' }],
    limit,
  });

  const rawJobs = Array.isArray(response?.job_listings) ? response.job_listings : [];
  const jobs = rawJobs.map((job) => ({
    id: job.crustdata_job_id,
    title: job.job_details?.title || '',
    category: job.job_details?.category || '',
    url: job.job_details?.url || '',
    workplaceType: job.job_details?.workplace_type || '',
    employmentType: job.job_details?.employment_type || '',
    location:
      job.location?.raw ||
      [job.location?.city, job.location?.country].filter(Boolean).join(', '),
    dateAdded: job.metadata?.date_added || null,
  }));

  const payload = {
    jobs,
    totalCount: response?.total_count ?? jobs.length,
  };

  await CompanyCache.upsertEntry('jobs', cacheKey, payload, companyName || domain || String(companyId));
  return { ...payload, cached: false };
}

/**
 * Search people currently at a company via POST /person/search (e.g. engineers or recruiters).
 */
async function searchCompanyPeople({ companyId, domain, companyName, title, limit = 10 }) {
  const cleanTitle = title?.trim() || '';
  const baseKey = buildCompanyKey({ companyId, domain, companyName });
  const cacheKey = `${baseKey}:title:${cleanTitle.toLowerCase()}:l:${limit}`;

  const cached = await CompanyCache.getValidEntry('people', cacheKey);
  if (cached) {
    return { ...cached.data, cached: true };
  }

  let companyCondition;
  if (companyId) {
    companyCondition = {
      field: 'experience.employment_details.current.company_id',
      type: '=',
      value: Number(companyId),
    };
  } else if (domain) {
    companyCondition = {
      field: 'experience.employment_details.current.company_website_domain',
      type: '=',
      value: domain.trim().toLowerCase(),
    };
  } else {
    companyCondition = {
      field: 'experience.employment_details.current.company_name',
      type: '(.)',
      value: companyName.trim(),
    };
  }

  const filters = cleanTitle
    ? {
        op: 'and',
        conditions: [
          companyCondition,
          { field: 'experience.employment_details.current.title', type: '(.)', value: cleanTitle },
        ],
      }
    : companyCondition;

  const response = await crustdataClient.post('/person/search', {
    filters,
    fields: PERSON_SEARCH_FIELDS,
    limit,
  });

  const rawProfiles = Array.isArray(response?.profiles) ? response.profiles : [];
  const people = rawProfiles.map((profile) => {
    const basic = profile.basic_profile || {};
    const currentRoles = profile.experience?.employment_details?.current || [];
    const primaryRole = currentRoles[0] || {};

    return {
      id: profile.crustdata_person_id,
      name: basic.name || '',
      title: basic.current_title || primaryRole.title || '',
      headline: basic.headline || '',
      location: basic.location?.raw || '',
      avatarUrl: basic.profile_picture_permalink || '',
      linkedinUrl:
        profile.social_handles?.professional_network_identifier?.profile_url || '',
    };
  });

  const payload = {
    people,
    totalCount: response?.total_count ?? people.length,
  };

  await CompanyCache.upsertEntry('people', cacheKey, payload, companyName || domain || String(companyId));
  return { ...payload, cached: false };
}

module.exports = {
  autocompleteCompanies,
  enrichCompany,
  searchCompanyJobs,
  searchCompanyPeople,
};
