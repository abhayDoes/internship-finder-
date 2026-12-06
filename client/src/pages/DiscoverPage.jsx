import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiError } from '../api/client';
import JobDetailDrawer from '../components/JobDetailDrawer';
import Navbar from '../components/Navbar';
import { useJobs, useSaveJob } from '../hooks/useJobs';

const INITIAL_DRAFT_FILTERS = {
  keyword: '',
  location: '',
  workplaceType: '',
  companySize: '',
  days: '',
  sort: 'newest',
};

const INITIAL_APPLIED_FILTERS = {
  q: '',
  location: '',
  workplaceType: '',
  companySize: '',
  days: '',
  sort: 'newest',
};

const WORKPLACE_OPTIONS = [
  { label: 'Remote', value: 'Remote' },
  { label: 'Hybrid', value: 'Hybrid' },
  { label: 'On-site', value: 'On-site' },
];

const COMPANY_SIZE_OPTIONS = [
  { label: 'Startup (1–200)', value: 'startup' },
  { label: 'Mid-size (201–5,000)', value: 'mid' },
  { label: 'Enterprise (5,001+)', value: 'enterprise' },
];

const POSTED_OPTIONS = [
  { label: 'Last 24 hours', value: '1' },
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 14 days', value: '14' },
  { label: 'Last 30 days', value: '30' },
];

// Deterministic high-contrast avatar tile palette
const LOGO_PALETTE = [
  { bg: 'bg-[#10b981]', text: 'text-white' },
  { bg: 'bg-[#ea580c]', text: 'text-white' },
  { bg: 'bg-[#0284c7]', text: 'text-white' },
  { bg: 'bg-[#111827]', text: 'text-[#dafa9c]' },
  { bg: 'bg-[#0d9488]', text: 'text-white' },
  { bg: 'bg-[#d97706]', text: 'text-white' },
];

function getCompanyStyle(companyName = '') {
  let hash = 0;
  for (let i = 0; i < companyName.length; i++) {
    hash = (hash * 31 + companyName.charCodeAt(i)) >>> 0;
  }
  return LOGO_PALETTE[hash % LOGO_PALETTE.length];
}

function getInitials(companyName = '') {
  const words = companyName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'LP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function formatLongCardDate(dateValue) {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatLocationUpper(job) {
  const raw = job.location || job.locationCountry || 'India';
  return raw.toUpperCase();
}

function buildTags(job) {
  const tags = [];
  if (job.category) {
    const shortCat = job.category.includes('Engineering')
      ? 'Engineering'
      : job.category.split(',')[0].trim();
    if (shortCat) tags.push(shortCat);
  }
  if (job.workplaceType) tags.push(job.workplaceType);
  tags.push(job.employmentType ? job.employmentType.replace(/_/g, ' ') : 'Internship');
  return [...new Set(tags)].slice(0, 3);
}

export default function DiscoverPage() {
  const [draft, setDraft] = useState(INITIAL_DRAFT_FILTERS);
  const [applied, setApplied] = useState(INITIAL_APPLIED_FILTERS);
  const [page, setPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState(null);
  const [actionError, setActionError] = useState('');
  const [hiddenJobIds, setHiddenJobIds] = useState(() => new Set());
  const [openSections, setOpenSections] = useState({
    workplace: true,
    size: true,
    posted: true,
  });

  const { data, isLoading, isFetching, isError, error, refetch } = useJobs({
    ...applied,
    page,
    limit: 12,
  });
  const saveJobMutation = useSaveJob();

  const rawJobs = data?.jobs || [];
  const jobs = useMemo(
    () => rawJobs.filter((j) => !hiddenJobIds.has(j._id)),
    [rawJobs, hiddenJobIds]
  );
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };
  const facets = data?.facets || { workplaceType: {}, companySize: {}, days: {} };

  const keywordChips = useMemo(
    () => draft.keyword.split(/\s+/).map((s) => s.trim()).filter(Boolean),
    [draft.keyword]
  );

  const hasActiveFilters = Boolean(
    applied.q ||
      applied.location ||
      applied.workplaceType ||
      applied.companySize ||
      applied.days ||
      applied.sort !== 'newest'
  );

  const hasUnappliedChanges =
    draft.keyword.trim() !== applied.q ||
    draft.location.trim() !== applied.location ||
    draft.workplaceType !== applied.workplaceType ||
    draft.companySize !== applied.companySize ||
    draft.days !== applied.days ||
    draft.sort !== applied.sort;

  function applyFilters(e) {
    if (e) e.preventDefault();
    setPage(1);
    setApplied({
      q: draft.keyword.trim(),
      location: draft.location.trim(),
      workplaceType: draft.workplaceType,
      companySize: draft.companySize,
      days: draft.days,
      sort: draft.sort,
    });
  }

  function resetFilters() {
    setDraft(INITIAL_DRAFT_FILTERS);
    setApplied(INITIAL_APPLIED_FILTERS);
    setHiddenJobIds(new Set());
    setPage(1);
  }

  function removeKeywordChip(chipToRemove) {
    const nextTokens = keywordChips.filter((c) => c !== chipToRemove);
    setDraft((prev) => ({ ...prev, keyword: nextTokens.join(' ') }));
  }

  function toggleSidebarValue(field, val) {
    setDraft((prev) => ({
      ...prev,
      [field]: prev[field] === val ? '' : val,
    }));
  }

  function handleDismissCard(e, jobId) {
    e.stopPropagation();
    setHiddenJobIds((prev) => {
      const next = new Set(prev);
      next.add(jobId);
      return next;
    });
  }

  async function handleQuickSave(e, jobId) {
    e.stopPropagation();
    setActionError('');
    try {
      await saveJobMutation.mutateAsync(jobId);
    } catch (err) {
      setActionError(getApiError(err).message);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#111111]">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8">
        {/* Top Unified Search Bar matching reference UI */}
        <form
          onSubmit={applyFilters}
          className="mb-7 rounded-[14px] border border-[#e5e7eb] bg-white shadow-[0_2px_8px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e7eb]">
            {/* Keyword input + quick token pills */}
            <div className="lg:col-span-5 flex flex-wrap items-center gap-2 px-4 py-3">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[#6b7280]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>

              {applied.q &&
                draft.keyword.trim() === applied.q &&
                keywordChips.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f3f4f6] px-2.5 py-1 text-[12px] font-medium text-[#111111]"
                  >
                    <span>{chip}</span>
                    <button
                      type="button"
                      onClick={() => removeKeywordChip(chip)}
                      aria-label={`Remove ${chip}`}
                      className="text-[#6b7280] hover:text-[#111111] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}

              <input
                type="search"
                value={draft.keyword}
                onChange={(e) => setDraft((prev) => ({ ...prev, keyword: e.target.value }))}
                placeholder="Role, skill, or company (e.g. swe, react, Richpanel)..."
                aria-label="Search roles or companies"
                className="min-w-[160px] flex-1 bg-transparent text-[14px] text-[#111111] placeholder:text-[#9ca3af] focus:outline-none"
              />
            </div>

            {/* Location input */}
            <div className="lg:col-span-3 flex items-center gap-2.5 px-4 py-3">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[#4b5563]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              <input
                type="text"
                value={draft.location}
                onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="India, Bengaluru, Mumbai..."
                aria-label="Filter by city in India"
                className="w-full bg-transparent text-[14px] text-[#111111] placeholder:text-[#9ca3af] focus:outline-none"
              />
            </div>

            {/* Workplace dropdown */}
            <div className="lg:col-span-2 flex items-center gap-2 px-4 py-3">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[#4b5563]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="7" width="18" height="13" rx="2" />
                <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              <select
                value={draft.workplaceType}
                onChange={(e) => setDraft((prev) => ({ ...prev, workplaceType: e.target.value }))}
                aria-label="Workplace mode"
                className="w-full bg-transparent text-[14px] text-[#111111] focus:outline-none cursor-pointer"
              >
                <option value="">All Workplaces</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </div>

            {/* Submit button segment */}
            <div className="lg:col-span-2 flex items-center justify-between gap-2 px-3 py-2 bg-[#fafafa] lg:bg-white">
              <button
                type="submit"
                disabled={isFetching}
                className="w-full h-[38px] rounded-[8px] bg-[#111111] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#262626] disabled:opacity-55 cursor-pointer"
              >
                {isFetching ? 'Searching...' : 'Search'}
              </button>
            </div>
          </div>
        </form>

        {/* Main 2-Column Discovery Grid */}
        <div className="flex flex-col lg:flex-row gap-7 items-start">
          {/* Left Filter Sidebar */}
          <aside className="w-full lg:w-[258px] shrink-0 space-y-5">
            {/* Workplace Filter Group */}
            <div className="border-b border-[#e5e7eb] pb-5">
              <button
                type="button"
                onClick={() => setOpenSections((s) => ({ ...s, workplace: !s.workplace }))}
                className="flex w-full items-center justify-between text-[14px] font-semibold text-[#111111] cursor-pointer"
              >
                <span>Type of Workplace</span>
                <span className="text-xs text-[#6b7280]">{openSections.workplace ? '⌃' : '⌄'}</span>
              </button>

              {openSections.workplace && (
                <div className="mt-3.5 space-y-2.5">
                  {WORKPLACE_OPTIONS.map((opt) => {
                    const checked = draft.workplaceType === opt.value;
                    const count = facets.workplaceType?.[opt.value] ?? 0;
                    return (
                      <label
                        key={opt.value}
                        className="flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSidebarValue('workplaceType', opt.value)}
                            className="h-4 w-4 rounded-[4px] border-[#d1d5db] accent-[#111111] cursor-pointer"
                          />
                          <span
                            className={`text-[13px] ${
                              checked ? 'font-medium text-[#111111]' : 'text-[#4b5563] group-hover:text-[#111111]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
                            checked
                              ? 'bg-[#d9f99d] text-[#14532d]'
                              : 'bg-[#e8ebef] text-[#4b5563]'
                          }`}
                        >
                          {count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Company Size Filter Group */}
            <div className="border-b border-[#e5e7eb] pb-5">
              <button
                type="button"
                onClick={() => setOpenSections((s) => ({ ...s, size: !s.size }))}
                className="flex w-full items-center justify-between text-[14px] font-semibold text-[#111111] cursor-pointer"
              >
                <span>Company Size</span>
                <span className="text-xs text-[#6b7280]">{openSections.size ? '⌃' : '⌄'}</span>
              </button>

              {openSections.size && (
                <div className="mt-3.5 space-y-2.5">
                  {COMPANY_SIZE_OPTIONS.map((opt) => {
                    const checked = draft.companySize === opt.value;
                    const count = facets.companySize?.[opt.value] ?? 0;
                    return (
                      <label
                        key={opt.value}
                        className="flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSidebarValue('companySize', opt.value)}
                            className="h-4 w-4 rounded-[4px] border-[#d1d5db] accent-[#111111] cursor-pointer"
                          />
                          <span
                            className={`text-[13px] ${
                              checked ? 'font-medium text-[#111111]' : 'text-[#4b5563] group-hover:text-[#111111]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
                            checked
                              ? 'bg-[#d9f99d] text-[#14532d]'
                              : 'bg-[#e8ebef] text-[#4b5563]'
                          }`}
                        >
                          {count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Posted Date Window Group */}
            <div className="border-b border-[#e5e7eb] pb-5">
              <button
                type="button"
                onClick={() => setOpenSections((s) => ({ ...s, posted: !s.posted }))}
                className="flex w-full items-center justify-between text-[14px] font-semibold text-[#111111] cursor-pointer"
              >
                <span>Posted Window</span>
                <span className="text-xs text-[#6b7280]">{openSections.posted ? '⌃' : '⌄'}</span>
              </button>

              {openSections.posted && (
                <div className="mt-3.5 space-y-2.5">
                  {POSTED_OPTIONS.map((opt) => {
                    const checked = draft.days === opt.value;
                    const count = facets.days?.[opt.value] ?? 0;
                    return (
                      <label
                        key={opt.value}
                        className="flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSidebarValue('days', opt.value)}
                            className="h-4 w-4 rounded-[4px] border-[#d1d5db] accent-[#111111] cursor-pointer"
                          />
                          <span
                            className={`text-[13px] ${
                              checked ? 'font-medium text-[#111111]' : 'text-[#4b5563] group-hover:text-[#111111]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
                            checked
                              ? 'bg-[#d9f99d] text-[#14532d]'
                              : 'bg-[#e8ebef] text-[#4b5563]'
                          }`}
                        >
                          {count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Apply & Reset Sidebar Actions */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => applyFilters()}
                disabled={isFetching}
                className="flex-1 h-10 rounded-[8px] bg-[#111111] text-[12px] font-semibold tracking-wider uppercase text-white transition-colors hover:bg-[#262626] disabled:opacity-55 cursor-pointer"
              >
                APPLY
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="flex-1 h-10 rounded-[8px] border border-[#d1d5db] bg-white text-[12px] font-semibold tracking-wider uppercase text-[#111111] transition-colors hover:bg-[#f3f4f6] cursor-pointer"
              >
                RESET
              </button>
            </div>

            {hasUnappliedChanges && (
              <p className="text-[12px] text-[#4b5563]">
                Filters updated. Click <span className="font-semibold text-[#111111]">APPLY</span> or{' '}
                <span className="font-semibold text-[#111111]">Search</span> to refresh results.
              </p>
            )}
          </aside>

          {/* Right Feed Area */}
          <section className="flex-1 min-w-0 w-full">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-[26px] sm:text-[30px] tracking-tight text-[#111111]">
                  <span className="font-bold">{pagination.total.toLocaleString()}</span>{' '}
                  <span className="font-normal text-[#4b5563]">
                    {pagination.total === 1 ? 'Internship Found' : 'Internships Found'}
                  </span>
                </h1>
                {hiddenJobIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setHiddenJobIds(new Set())}
                    className="text-[13px] font-medium text-[#4b5563] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                  >
                    Show {hiddenJobIds.size} hidden
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <select
                  value={draft.sort}
                  onChange={(e) => {
                    const nextSort = e.target.value;
                    setDraft((prev) => ({ ...prev, sort: nextSort }));
                    setPage(1);
                    setApplied((prev) => ({ ...prev, sort: nextSort }));
                  }}
                  aria-label="Sort results"
                  className="h-9 rounded-[8px] border border-[#d1d5db] bg-white px-3 text-[13px] font-medium text-[#111111] focus:outline-none cursor-pointer"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="oldest">Sort: Oldest</option>
                  <option value="company">Sort: Company A–Z</option>
                  <option value="headcount">Sort: Largest company</option>
                </select>

                <Link
                  to="/board"
                  className="inline-flex h-9 items-center rounded-[8px] border border-[#d1d5db] bg-white px-3.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#f3f4f6]"
                >
                  Open board →
                </Link>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mb-5 flex items-center justify-between rounded-[10px] border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError('')}
                  className="text-[13px] font-medium text-rose-700 hover:text-rose-950 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="flex h-64 items-center justify-center rounded-[14px] border border-[#e5e7eb] bg-white text-sm text-[#6b7280]">
                Loading internships...
              </div>
            ) : isError ? (
              <div className="rounded-[14px] border border-rose-300 bg-rose-50 p-6 text-sm text-rose-900">
                <p className="font-medium">{getApiError(error).message}</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-4 h-9 rounded-[8px] border border-rose-300 bg-white px-4 text-xs font-medium text-rose-900 hover:bg-rose-100 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : jobs.length === 0 ? (
              <div className="rounded-[14px] border border-[#e5e7eb] bg-white p-12 text-center">
                <h2 className="text-base font-semibold text-[#111111]">
                  No matching internships found
                </h2>
                <p className="mt-1.5 text-sm text-[#6b7280]">
                  {hasActiveFilters || hiddenJobIds.size > 0
                    ? 'Try clearing or broadening your search filters.'
                    : 'Run npm run sync:jobs in server/ or enable the sync schedule to load roles.'}
                </p>
                {(hasActiveFilters || hiddenJobIds.size > 0) && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-5 h-10 rounded-[8px] bg-[#111111] px-5 text-sm font-medium text-white hover:bg-[#262626] cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {jobs.map((job) => {
                    const postedLabel = formatLongCardDate(job.postedAt);
                    const isSavingThis =
                      saveJobMutation.isPending && saveJobMutation.variables === job._id;
                    const logoStyle = getCompanyStyle(job.companyName);
                    const tags = buildTags(job);

                    return (
                      <article
                        key={job._id}
                        onClick={() => setSelectedJob(job)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedJob(job);
                          }
                        }}
                        className="group flex flex-col justify-between rounded-[14px] border border-[#e5e7eb] bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-[0_10px_28px_rgba(15,23,42,0.06)] cursor-pointer"
                      >
                        <div>
                          {/* Top row: Avatar + Role Title / Company + Menu dots */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] font-mono text-sm font-bold ${logoStyle.bg} ${logoStyle.text}`}
                              >
                                {getInitials(job.companyName)}
                              </div>
                              <div className="min-w-0">
                                <h2 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#111111] group-hover:text-black">
                                  {job.title}
                                </h2>
                                <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                                  {job.companyName}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedJob(job);
                              }}
                              aria-label="Inspect role overview"
                              className="shrink-0 rounded-md p-1 text-[#9ca3af] hover:bg-[#f3f4f6] hover:text-[#111111] cursor-pointer"
                            >
                              •••
                            </button>
                          </div>

                          {/* Location row */}
                          <div className="mt-3.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#374151]">
                            <svg
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 text-[#4b5563]"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" />
                              <circle cx="12" cy="10" r="2.5" />
                            </svg>
                            <span className="truncate">{formatLocationUpper(job)}</span>
                          </div>

                          {/* 3-column metadata strip */}
                          <div className="mt-3 grid grid-cols-3 gap-2 text-[12px] font-semibold text-[#111111]">
                            <span className="truncate capitalize">
                              {(job.employmentType || 'Internship').replace(/_/g, ' ')}
                            </span>
                            <span className="truncate text-center">
                              {job.workplaceType || 'In-office'}
                            </span>
                            <span className="truncate text-right font-mono">
                              {job.companyHeadcountRange ? `${job.companyHeadcountRange} emp` : 'India'}
                            </span>
                          </div>

                          {/* 3-line summary snippet */}
                          <p className="mt-3 line-clamp-3 text-[13px] leading-[1.55] text-[#6b7280]">
                            {job.excerpt ||
                              'Open to see role highlights, required technical fundamentals, and application link.'}
                          </p>

                          {/* Neutral category/tag pills */}
                          <div className="mt-3.5 flex flex-wrap gap-1.5">
                            {tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-[6px] bg-[#f3f4f6] px-2.5 py-1 text-[11px] font-medium text-[#4b5563]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Card Footer: Posted Date + Dismiss / Save Heart */}
                        <div className="mt-4 flex items-center justify-between border-t border-[#f1f3f5] pt-3">
                          <span className="text-[12px] text-[#6b7280]">
                            {postedLabel || 'Recently synced'}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => handleDismissCard(e, job._id)}
                              title="Hide from feed"
                              aria-label="Hide from feed"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[14px] text-[#6b7280] transition-colors hover:bg-[#f3f4f6] hover:text-[#111111] cursor-pointer"
                            >
                              ✕
                            </button>

                            <button
                              type="button"
                              disabled={job.isSaved || isSavingThis}
                              onClick={(e) => handleQuickSave(e, job._id)}
                              title={job.isSaved ? 'Saved to board' : 'Save to board'}
                              aria-label={job.isSaved ? 'Saved to board' : 'Save to board'}
                              className={`inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-medium transition-colors ${
                                job.isSaved
                                  ? 'bg-[#d9f99d] text-[#14532d] cursor-default'
                                  : 'bg-[#f3f4f6] text-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer'
                              }`}
                            >
                              <span>{job.isSaved ? '♥' : '♡'}</span>
                              <span>
                                {job.isSaved ? 'Saved' : isSavingThis ? '...' : 'Save'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {pagination.totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-between border-t border-[#e5e7eb] pt-5 text-sm">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="h-9 rounded-[8px] border border-[#d1d5db] bg-white px-4 text-[13px] font-medium text-[#111111] disabled:opacity-45 hover:bg-[#f3f4f6] cursor-pointer"
                    >
                      ← Previous
                    </button>
                    <span className="font-mono text-xs text-[#6b7280]">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="h-9 rounded-[8px] border border-[#d1d5db] bg-white px-4 text-[13px] font-medium text-[#111111] disabled:opacity-45 hover:bg-[#f3f4f6] cursor-pointer"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <JobDetailDrawer
        previewJob={selectedJob}
        onClose={() => setSelectedJob(null)}
      />
    </div>
  );
}
