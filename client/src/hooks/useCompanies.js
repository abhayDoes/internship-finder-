import { useQuery } from '@tanstack/react-query';
import {
  autocompleteCompanies,
  enrichCompany,
  fetchCompanyJobs,
  fetchCompanyPeople,
} from '../api/companiesApi';
import { useDebounce } from './useDebounce';

export function useCompanyAutocomplete(query, enabled = true) {
  const debouncedQuery = useDebounce(query.trim(), 350);

  return useQuery({
    queryKey: ['companies', 'autocomplete', debouncedQuery.toLowerCase()],
    queryFn: () => autocompleteCompanies(debouncedQuery, 8),
    enabled: enabled && debouncedQuery.length >= 2,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useCompanyEnrich({ domain, name }, enabled = true) {
  const key = domain?.trim().toLowerCase() || name?.trim().toLowerCase() || '';

  return useQuery({
    queryKey: ['companies', 'enrich', key],
    queryFn: () => enrichCompany({ domain, name }),
    enabled: enabled && Boolean(key),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useCompanyJobs({ companyId, domain, companyName, role }, enabled = false) {
  const companyKey = companyId || domain?.trim().toLowerCase() || companyName?.trim().toLowerCase() || '';
  const roleKey = (role || '').trim().toLowerCase();

  return useQuery({
    queryKey: ['companies', 'jobs', companyKey, roleKey],
    queryFn: () => fetchCompanyJobs({ companyId, domain, companyName, role, limit: 10 }),
    enabled: enabled && Boolean(companyKey),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useCompanyPeople({ companyId, domain, companyName, title }, enabled = false) {
  const companyKey = companyId || domain?.trim().toLowerCase() || companyName?.trim().toLowerCase() || '';
  const titleKey = (title || '').trim().toLowerCase();

  return useQuery({
    queryKey: ['companies', 'people', companyKey, titleKey],
    queryFn: () => fetchCompanyPeople({ companyId, domain, companyName, title, limit: 10 }),
    enabled: enabled && Boolean(companyKey),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
