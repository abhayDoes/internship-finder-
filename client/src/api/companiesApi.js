import apiClient from './client';

export async function autocompleteCompanies(query, limit = 8) {
  const { data } = await apiClient.get('/companies/autocomplete', {
    params: { q: query, limit },
  });
  return data;
}

export async function enrichCompany({ domain, name }) {
  const { data } = await apiClient.get('/companies/enrich', {
    params: {
      ...(domain ? { domain } : {}),
      ...(name ? { name } : {}),
    },
  });
  return data;
}

export async function fetchCompanyJobs({ companyId, domain, companyName, role, limit = 10 }) {
  const { data } = await apiClient.get('/companies/jobs', {
    params: {
      ...(companyId ? { companyId } : {}),
      ...(domain ? { domain } : {}),
      ...(companyName ? { companyName } : {}),
      ...(role ? { role } : {}),
      limit,
    },
  });
  return data;
}

export async function fetchCompanyPeople({ companyId, domain, companyName, title, limit = 10 }) {
  const { data } = await apiClient.get('/companies/people', {
    params: {
      ...(companyId ? { companyId } : {}),
      ...(domain ? { domain } : {}),
      ...(companyName ? { companyName } : {}),
      ...(title ? { title } : {}),
      limit,
    },
  });
  return data;
}
