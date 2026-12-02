import { useEffect, useState } from 'react';
import { getApiError } from '../api/client';
import { useAddContact, useRemoveContact } from '../hooks/useApplications';
import {
  useCompanyEnrich,
  useCompanyJobs,
  useCompanyPeople,
} from '../hooks/useCompanies';

function formatUsdCompact(amount) {
  if (amount === null || amount === undefined) return 'N/A';
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`;
  return `$${amount}`;
}

function formatDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const PERSON_PRESETS = [
  { label: 'All', value: '' },
  { label: 'Recruiters', value: 'recruiter' },
  { label: 'Software Engineers', value: 'software engineer' },
  { label: 'Engineering Managers', value: 'engineering manager' },
];

export default function CompanyDetailDrawer({
  application,
  onClose,
  onEdit,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [roleInput, setRoleInput] = useState('');
  const [committedRole, setCommittedRole] = useState('');
  const [titleInput, setTitleInput] = useState('recruiter');
  const [committedTitle, setCommittedTitle] = useState('recruiter');
  const [contactError, setContactError] = useState('');

  const addContactMutation = useAddContact();
  const removeContactMutation = useRemoveContact();

  useEffect(() => {
    setActiveTab('overview');
    setRoleInput('');
    setCommittedRole('');
    setTitleInput('recruiter');
    setCommittedTitle('recruiter');
    setContactError('');
  }, [application?._id]);

  useEffect(() => {
    if (!application) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [application, onClose]);

  const enrichQuery = useCompanyEnrich(
    { name: application?.companyName },
    Boolean(application)
  );
  const enrichedCompany = enrichQuery.data?.company || null;

  const jobsQuery = useCompanyJobs(
    {
      companyId: enrichedCompany?.crustdataCompanyId,
      domain: enrichedCompany?.domain,
      companyName: application?.companyName,
      role: committedRole,
    },
    Boolean(application) && activeTab === 'jobs'
  );

  const peopleQuery = useCompanyPeople(
    {
      companyId: enrichedCompany?.crustdataCompanyId,
      domain: enrichedCompany?.domain,
      companyName: application?.companyName,
      title: committedTitle,
    },
    Boolean(application) && activeTab === 'people'
  );

  if (!application) return null;

  const savedContacts = application.contacts || [];

  function isPersonSaved(person) {
    return savedContacts.some(
      (c) =>
        (person.linkedinUrl && c.linkedinUrl === person.linkedinUrl) ||
        c.name.toLowerCase() === person.name.toLowerCase()
    );
  }

  async function handleSaveContact(person) {
    setContactError('');
    try {
      await addContactMutation.mutateAsync({
        applicationId: application._id,
        contact: {
          name: person.name,
          title: person.title || '',
          linkedinUrl: person.linkedinUrl || '',
          notes: person.location ? `Location: ${person.location}` : '',
        },
      });
    } catch (err) {
      setContactError(getApiError(err).message);
    }
  }

  async function handleRemoveContact(contactId) {
    setContactError('');
    try {
      await removeContactMutation.mutateAsync({
        applicationId: application._id,
        contactId,
      });
    } catch (err) {
      setContactError(getApiError(err).message);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/70 backdrop-blur-xs">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${application.companyName} details`}
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div className="flex items-start gap-3.5 min-w-0">
            {enrichedCompany?.logoUrl ? (
              <img
                src={enrichedCompany.logoUrl}
                alt={`${application.companyName} logo`}
                className="h-11 w-11 shrink-0 rounded-xl border border-slate-700 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600/20 text-base font-bold text-indigo-300 border border-indigo-500/30">
                {application.companyName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold text-white">
                  {application.companyName}
                </h2>
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                  {application.status}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm text-slate-300">
                {application.role}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                {application.appliedDate && (
                  <span>Applied {formatDate(application.appliedDate)}</span>
                )}
                {application.jobUrl && (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:text-indigo-300"
                  >
                    Job posting ↗
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(application)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-lg px-2 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Tabs */}
        <nav className="flex gap-1 border-b border-slate-800 px-6 pt-2">
          {[
            { id: 'overview', label: 'Company Info' },
            { id: 'jobs', label: 'Open Jobs' },
            { id: 'people', label: `People & Contacts (${savedContacts.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                activeTab === tab.id
                  ? 'border-indigo-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Application Notes */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Application Notes
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">
                  {application.notes || 'No notes added yet. Click Edit to add prep notes.'}
                </p>
              </section>

              {/* Crustdata Enrichment */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Company Intelligence (Crustdata)
                  </h3>
                  {enrichQuery.data && (
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {enrichQuery.data.cached ? 'Cached (7d TTL)' : 'Fresh lookup'}
                    </span>
                  )}
                </div>

                {enrichQuery.isLoading ? (
                  <p className="text-sm text-slate-400">Loading company profile...</p>
                ) : enrichQuery.isError ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                    {getApiError(enrichQuery.error).message}
                  </div>
                ) : enrichedCompany ? (
                  <div className="space-y-4">
                    {enrichedCompany.description && (
                      <p className="text-sm leading-relaxed text-slate-300">
                        {enrichedCompany.description}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                        <p className="text-xs text-slate-400">Headcount</p>
                        <p className="mt-1 text-base font-semibold text-white">
                          {enrichedCompany.headcount?.total
                            ? enrichedCompany.headcount.total.toLocaleString()
                            : enrichedCompany.headcount?.range || 'N/A'}
                        </p>
                        {enrichedCompany.headcount?.growthYoY !== null &&
                          enrichedCompany.headcount?.growthYoY !== undefined && (
                            <p className="mt-0.5 text-xs text-emerald-400">
                              {enrichedCompany.headcount.growthYoY > 0 ? '+' : ''}
                              {enrichedCompany.headcount.growthYoY.toFixed(1)}% YoY
                            </p>
                          )}
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                        <p className="text-xs text-slate-400">Total Funding</p>
                        <p className="mt-1 text-base font-semibold text-white">
                          {formatUsdCompact(enrichedCompany.funding?.totalInvestmentUsd)}
                        </p>
                        {enrichedCompany.funding?.lastRoundType && (
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {enrichedCompany.funding.lastRoundType.replace(/_/g, ' ')}
                          </p>
                        )}
                      </div>

                      <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 sm:col-span-1">
                        <p className="text-xs text-slate-400">Company Type</p>
                        <p className="mt-1 truncate text-base font-semibold text-white">
                          {enrichedCompany.companyType || 'N/A'}
                        </p>
                        {enrichedCompany.yearFounded && (
                          <p className="mt-0.5 text-xs text-slate-400">
                            Founded {enrichedCompany.yearFounded}
                          </p>
                        )}
                      </div>
                    </div>

                    {enrichedCompany.industries?.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-medium text-slate-400">Industries</p>
                        <div className="flex flex-wrap gap-1.5">
                          {enrichedCompany.industries.map((ind) => (
                            <span
                              key={ind}
                              className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200"
                            >
                              {ind}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-400">Tech Stack</p>
                      {enrichedCompany.techStack?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {enrichedCompany.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-200"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Tech stack data is not enabled on the current Crustdata plan.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs">
                      {enrichedCompany.website && (
                        <a
                          href={enrichedCompany.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500"
                        >
                          Website ↗
                        </a>
                      )}
                      {enrichedCompany.linkedinUrl && (
                        <a
                          href={enrichedCompany.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500"
                        >
                          LinkedIn ↗
                        </a>
                      )}
                    </div>
                  </div>
                ) : null}
              </section>

              {/* Saved Contacts preview */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Saved Contacts ({savedContacts.length})
                </h3>
                {savedContacts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No contacts saved yet. Open the People &amp; Contacts tab to find recruiters or engineers.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {savedContacts.map((c) => (
                      <li
                        key={c._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{c.name}</p>
                          <p className="truncate text-xs text-slate-400">{c.title}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {c.linkedinUrl && (
                            <a
                              href={c.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-indigo-400 hover:text-indigo-300"
                            >
                              Profile ↗
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveContact(c._id)}
                            disabled={removeContactMutation.isPending}
                            className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {activeTab === 'jobs' && (
            <section className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setCommittedRole(roleInput.trim());
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  placeholder="Filter role title (e.g. intern, software)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 cursor-pointer"
                >
                  Search
                </button>
              </form>

              {jobsQuery.isLoading ? (
                <p className="text-sm text-slate-400">Searching open roles...</p>
              ) : jobsQuery.isError ? (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
                  {getApiError(jobsQuery.error).message}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Showing {jobsQuery.data?.jobs?.length || 0} of{' '}
                      {jobsQuery.data?.totalCount ?? 0} open listings
                    </span>
                    {jobsQuery.data && (
                      <span>{jobsQuery.data.cached ? 'Cached' : 'Live'}</span>
                    )}
                  </div>

                  {jobsQuery.data?.jobs?.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                      No matching job listings found.
                    </p>
                  ) : (
                    jobsQuery.data?.jobs?.map((job) => (
                      <div
                        key={job.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-white">{job.title}</h4>
                          <p className="mt-1 text-xs text-slate-400">
                            {[job.location, job.workplaceType, job.employmentType]
                              .filter(Boolean)
                              .join(' • ') || 'Location unspecified'}
                          </p>
                          {job.dateAdded && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              Posted {formatDate(job.dateAdded)}
                            </p>
                          )}
                        </div>
                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:border-indigo-500/50 hover:text-indigo-200"
                          >
                            Apply ↗
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          )}

          {activeTab === 'people' && (
            <section className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {PERSON_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTitleInput(preset.value);
                      setCommittedTitle(preset.value);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                      committedTitle === preset.value
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setCommittedTitle(titleInput.trim());
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Search title (e.g. recruiter, engineer)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 cursor-pointer"
                >
                  Search
                </button>
              </form>

              {contactError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
                >
                  {contactError}
                </div>
              )}

              {peopleQuery.isLoading ? (
                <p className="text-sm text-slate-400">Searching people at {application.companyName}...</p>
              ) : peopleQuery.isError ? (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
                  {getApiError(peopleQuery.error).message}
                </div>
              ) : (
                <div className="space-y-3">
                  {peopleQuery.data?.people?.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                      No matching people found for that filter.
                    </p>
                  ) : (
                    peopleQuery.data?.people?.map((person) => {
                      const alreadySaved = isPersonSaved(person);
                      return (
                        <div
                          key={person.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {person.avatarUrl ? (
                              <img
                                src={person.avatarUrl}
                                alt={person.name}
                                className="h-10 w-10 shrink-0 rounded-full object-cover border border-slate-700"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-slate-300">
                                {person.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0">
                              <h4 className="truncate text-sm font-semibold text-white">
                                {person.name}
                              </h4>
                              <p className="truncate text-xs text-slate-300">
                                {person.title || person.headline}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                                {person.location && <span>{person.location}</span>}
                                {person.linkedinUrl && (
                                  <a
                                    href={person.linkedinUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-indigo-400 hover:text-indigo-300"
                                  >
                                    LinkedIn ↗
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={alreadySaved || addContactMutation.isPending}
                            onClick={() => handleSaveContact(person)}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                              alreadySaved
                                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300 cursor-default'
                                : 'bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer'
                            }`}
                          >
                            {alreadySaved ? 'Saved ✓' : 'Save as contact'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
