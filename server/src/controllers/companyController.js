const crustdataService = require('../services/crustdataService');

/**
 * GET /api/companies/autocomplete?q=...&limit=...
 */
async function autocomplete(req, res) {
  const { q, limit } = req.query;
  const result = await crustdataService.autocompleteCompanies({ query: q, limit });
  res.status(200).json(result);
}

/**
 * GET /api/companies/enrich?domain=...&name=...
 */
async function enrich(req, res) {
  const { domain, name } = req.query;
  const result = await crustdataService.enrichCompany({ domain, name });
  res.status(200).json(result);
}

/**
 * GET /api/companies/jobs?companyId=...&domain=...&companyName=...&role=...&limit=...
 */
async function jobs(req, res) {
  const { companyId, domain, companyName, role, limit } = req.query;
  const result = await crustdataService.searchCompanyJobs({
    companyId,
    domain,
    companyName,
    role,
    limit,
  });
  res.status(200).json(result);
}

/**
 * GET /api/companies/people?companyId=...&domain=...&companyName=...&title=...&limit=...
 */
async function people(req, res) {
  const { companyId, domain, companyName, title, limit } = req.query;
  const result = await crustdataService.searchCompanyPeople({
    companyId,
    domain,
    companyName,
    title,
    limit,
  });
  res.status(200).json(result);
}

module.exports = { autocomplete, enrich, jobs, people };
