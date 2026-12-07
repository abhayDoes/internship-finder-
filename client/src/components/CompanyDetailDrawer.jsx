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
  { label: 'Software engineers', value: 'software engineer' },
  { label: 'Engineering managers', value: 'engineering manager' },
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
    <div className="fixed inset-0 z-40 flex justify-end bg-black/75 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${application.companyName} details`}
        className="flex h-full w-full max-w-2xl flex-col border-l border-white/10 bg-[#141414] shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div className="flex items-start gap-3.5 min-w-0">
            {enrichedCompany?.logoUrl ? (
              <img
                src={enrichedCompany.logoUrl}
                alt={`${application.companyName} logo`}
                className="h-11 w-11 shrink-0 rounded-[8px] border border-white/15 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border border-[#dafa9c]/30 bg-[#dafa9c]/10 font-mono text-sm font-semibold text-[#dafa9c]">
                {application.companyName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-medium tracking-[-0.02em] text-white">
                  {application.companyName}
                </h2>
                <span className="rounded-[6px] border border-[#dafa9c]/35 bg-[#dafa9c]/10 px-2.5 py-0.5 text-xs font-medium text-[#dafa9c]">
                  {application.status}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm text-[#d4d4d4]">
                {application.role}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs text-[#9a9a9a]">
                {application.appliedDate && (
                  <span>Applied {formatDate(application.appliedDate)}</span>
                )}
                {application.jobUrl && (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#dafa9c] underline-offset-4 hover:underline"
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
              className="ir-btn-secondary !min-h-[36px] !px-3 !text-xs"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm text-[#9a9a9a] hover:bg-[#222222] hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Tabs */}
        <nav className="flex gap-2 border-b border-white/10 px-6 pt-2">
          {[
            { id: 'overview', label: 'Company info' },
            { id: 'jobs', label: 'Open jobs' },
            { id: 'people', label: `People & contacts (${savedContacts.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#dafa9c] text-white'
                  : 'border-transparent text-[#9a9a9a] hover:text-white'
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
              <section className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4">
                <h3 className="text-[13px] font-medium text-[#9a9a9a]">
                  Application notes
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#e5e5e5]">
                  {application.notes || 'No notes added yet. Click Edit to add prep notes.'}
                </p>
              </section>

              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-medium text-[#9a9a9a]">
                    Company intelligence
                  </h3>
                  {enrichQuery.data && (
                    <span className="rounded-[6px] border border-white/10 bg-[#1a1a1a] px-2.5 py-0.5 font-mono text-xs text-[#9a9a9a]">
                      {enrichQuery.data.cached ? 'Cached (7d)' : 'Live lookup'}
                    </span>
                  )}
                </div>

                {enrichQuery.isLoading ? (
                  <p className="text-sm text-[#9a9a9a]">Loading company profile...</p>
                ) : enrichQuery.isError ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                    {getApiError(enrichQuery.error).message}
                  </div>
                ) : enrichedCompany ? (
                  <div className="space-y-4">
                    {enrichedCompany.description && (
                      <p className="text-[15px] leading-relaxed text-[#d4d4d4]">
                        {enrichedCompany.description}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
                        <p className="text-[13px] text-[#9a9a9a]">Headcount</p>
                        <p className="mt-1 font-mono text-base font-medium text-white">
                          {enrichedCompany.headcount?.total
                            ? enrichedCompany.headcount.total.toLocaleString()
                            : enrichedCompany.headcount?.range || 'N/A'}
                        </p>
                        {enrichedCompany.headcount?.growthYoY !== null &&
                          enrichedCompany.headcount?.growthYoY !== undefined && (
                            <p className="mt-0.5 font-mono text-xs text-[#dafa9c]">
                              {enrichedCompany.headcount.growthYoY > 0 ? '+' : ''}
                              {enrichedCompany.headcount.growthYoY.toFixed(1)}% YoY
                            </p>
                          )}
                      </div>

                      <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
                        <p className="text-[13px] text-[#9a9a9a]">Total funding</p>
                        <p className="mt-1 font-mono text-base font-medium text-white">
                          {formatUsdCompact(enrichedCompany.funding?.totalInvestmentUsd)}
                        </p>
                        {enrichedCompany.funding?.lastRoundType && (
                          <p className="mt-0.5 truncate text-xs text-[#9a9a9a]">
                            {enrichedCompany.funding.lastRoundType.replace(/_/g, ' ')}
                          </p>
                        )}
                      </div>

                      <div className="col-span-2 rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5 sm:col-span-1">
                        <p className="text-[13px] text-[#9a9a9a]">Company type</p>
                        <p className="mt-1 truncate text-base font-medium text-white">
                          {enrichedCompany.companyType || 'N/A'}
                        </p>
                        {enrichedCompany.yearFounded && (
                          <p className="mt-0.5 font-mono text-xs text-[#9a9a9a]">
                            Founded {enrichedCompany.yearFounded}
                          </p>
                        )}
                      </div>
                    </div>

                    {enrichedCompany.industries?.length > 0 && (
                      <div>
                        <p className="mb-2 text-[13px] font-medium text-[#9a9a9a]">Industries</p>
                        <div className="flex flex-wrap gap-1.5">
                          {enrichedCompany.industries.map((ind) => (
                            <span
                              key={ind}
                              className="rounded-[6px] border border-white/10 bg-[#1a1a1a] px-2.5 py-1 text-xs text-[#d4d4d4]"
                            >
                              {ind}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="mb-2 text-[13px] font-medium text-[#9a9a9a]">Tech stack</p>
                      {enrichedCompany.techStack?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {enrichedCompany.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-[6px] border border-[#dafa9c]/30 bg-[#dafa9c]/10 px-2.5 py-1 text-xs text-[#dafa9c]"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[13px] text-[#757575]">
                          Tech stack data is not enabled on the current Crustdata plan.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {enrichedCompany.website && (
                        <a
                          href={enrichedCompany.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ir-btn-secondary !min-h-[36px] !px-3 !text-xs"
                        >
                          Website ↗
                        </a>
                      )}
                      {enrichedCompany.linkedinUrl && (
                        <a
                          href={enrichedCompany.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ir-btn-secondary !min-h-[36px] !px-3 !text-xs"
                        >
                          LinkedIn ↗
                        </a>
                      )}
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="space-y-3">
                <h3 className="text-[13px] font-medium text-[#9a9a9a]">
                  Saved contacts ({savedContacts.length})
                </h3>
                {savedContacts.length === 0 ? (
                  <p className="text-[13px] text-[#757575]">
                    No contacts saved yet. Open People &amp; contacts to find recruiters or engineers.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {savedContacts.map((c) => (
                      <li
                        key={c._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{c.name}</p>
                          <p className="truncate text-xs text-[#9a9a9a]">{c.title}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {c.linkedinUrl && (
                            <a
                              href={c.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-[#dafa9c] underline-offset-4 hover:underline"
                            >
                              Profile ↗
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveContact(c._id)}
                            disabled={removeContactMutation.isPending}
                            className="text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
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
                className="flex gap-2.5"
              >
                <input
                  type="text"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  placeholder="Filter role title (e.g. intern, software)..."
                  className="ir-input flex-1 px-3 py-2"
                />
                <button type="submit" className="ir-btn-primary">
                  Search
                </button>
              </form>

              {jobsQuery.isLoading ? (
                <p className="text-sm text-[#9a9a9a]">Searching open roles...</p>
              ) : jobsQuery.isError ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
                  {getApiError(jobsQuery.error).message}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between font-mono text-xs text-[#9a9a9a]">
                    <span>
                      Showing {jobsQuery.data?.jobs?.length || 0} of{' '}
                      {jobsQuery.data?.totalCount ?? 0} open listings
                    </span>
                    {jobsQuery.data && (
                      <span>{jobsQuery.data.cached ? 'Cached' : 'Live'}</span>
                    )}
                  </div>

                  {jobsQuery.data?.jobs?.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-[#1a1a1a] p-6 text-center text-sm text-[#9a9a9a]">
                      No matching job listings found.
                    </p>
                  ) : (
                    jobsQuery.data?.jobs?.map((job) => (
                      <div
                        key={job.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] p-4"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-medium text-white">{job.title}</h4>
                          <p className="mt-1 text-xs text-[#9a9a9a]">
                            {[job.location, job.workplaceType, job.employmentType]
                              .filter(Boolean)
                              .join(' • ') || 'Location unspecified'}
                          </p>
                          {job.dateAdded && (
                            <p className="mt-1 font-mono text-xs text-[#757575]">
                              Posted {formatDate(job.dateAdded)}
                            </p>
                          )}
                        </div>
                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ir-btn-secondary !min-h-[36px] !px-3 !text-xs shrink-0"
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
              <div className="flex flex-wrap gap-2">
                {PERSON_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTitleInput(preset.value);
                      setCommittedTitle(preset.value);
                    }}
                    className={`rounded-[8px] px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      committedTitle === preset.value
                        ? 'bg-[#dafa9c] text-[#0f0f0f]'
                        : 'border border-white/10 bg-[#1a1a1a] text-[#d4d4d4] hover:border-white/25 hover:text-white'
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
                className="flex gap-2.5"
              >
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Search title (e.g. recruiter, engineer)..."
                  className="ir-input flex-1 px-3 py-2"
                />
                <button type="submit" className="ir-btn-primary">
                  Search
                </button>
              </form>

              {contactError && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
                >
                  {contactError}
                </div>
              )}

              {peopleQuery.isLoading ? (
                <p className="text-sm text-[#9a9a9a]">
                  Searching people at {application.companyName}...
                </p>
              ) : peopleQuery.isError ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
                  {getApiError(peopleQuery.error).message}
                </div>
              ) : (
                <div className="space-y-3">
                  {peopleQuery.data?.people?.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-[#1a1a1a] p-6 text-center text-sm text-[#9a9a9a]">
                      No matching people found for that filter.
                    </p>
                  ) : (
                    peopleQuery.data?.people?.map((person) => {
                      const alreadySaved = isPersonSaved(person);
                      return (
                        <div
                          key={person.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] p-4"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {person.avatarUrl ? (
                              <img
                                src={person.avatarUrl}
                                alt={person.name}
                                className="h-10 w-10 shrink-0 rounded-full object-cover border border-white/15"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#222222] font-mono text-xs font-medium text-[#d4d4d4]">
                                {person.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0">
                              <h4 className="truncate text-sm font-medium text-white">
                                {person.name}
                              </h4>
                              <p className="truncate text-xs text-[#b8b8b8]">
                                {person.title || person.headline}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#9a9a9a]">
                                {person.location && <span>{person.location}</span>}
                                {person.linkedinUrl && (
                                  <a
                                    href={person.linkedinUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-[#dafa9c] underline-offset-4 hover:underline"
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
                            className={
                              alreadySaved
                                ? 'inline-flex min-h-[36px] shrink-0 items-center rounded-[8px] border border-emerald-500/35 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 cursor-default'
                                : 'ir-btn-primary !min-h-[36px] !px-3 !text-xs shrink-0'
                            }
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
