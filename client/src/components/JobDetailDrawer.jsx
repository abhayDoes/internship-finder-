import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiError } from '../api/client';
import { useJobDetail, useSaveJob } from '../hooks/useJobs';
import { formatJobDescription } from '../utils/formatJobDescription';

function formatDate(dateVal) {
  if (!dateVal) return null;
  const parsed = new Date(dateVal);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function JobDetailDrawer({ previewJob, onClose }) {
  const jobId = previewJob?._id || null;
  const detailQuery = useJobDetail(jobId);
  const saveJobMutation = useSaveJob();
  const [saveError, setSaveError] = useState('');

  const job = detailQuery.data || previewJob;
  const parsedDescription = useMemo(
    () =>
      formatJobDescription(detailQuery.data?.description, {
        title: job?.title,
        location: job?.location,
        workplaceType: job?.workplaceType,
      }),
    [detailQuery.data?.description, job?.title, job?.location, job?.workplaceType]
  );

  useEffect(() => {
    setSaveError('');
  }, [jobId]);

  useEffect(() => {
    if (!jobId) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [jobId, onClose]);

  if (!jobId || !job) return null;

  async function handleSave() {
    setSaveError('');
    try {
      await saveJobMutation.mutateAsync(job._id);
    } catch (err) {
      setSaveError(getApiError(err).message);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${job.title} at ${job.companyName}`}
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#e5e7eb] bg-white text-[#111111] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#3f6212] bg-[#d9f99d] px-2.5 py-0.5 rounded-full">
                {job.companyName}
              </span>
              {job.workplaceType && (
                <span className="rounded-[6px] border border-[#e5e7eb] bg-[#f6f7f9] px-2.5 py-0.5 text-xs font-medium text-[#4b5563]">
                  {job.workplaceType}
                </span>
              )}
              {job.status === 'closed' && (
                <span className="rounded-[6px] border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                  Closed
                </span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[#111111]">
              {job.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs text-[#6b7280]">
              <span>{job.location || 'Location not specified'}</span>
              {job.postedAt && <span>Posted {formatDate(job.postedAt)}</span>}
              {job.source && <span className="capitalize">via {job.source}</span>}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close job drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111111] cursor-pointer"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 bg-[#fafafa]">
          {saveError && (
            <div
              role="alert"
              className="rounded-[8px] border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
            >
              {saveError}
            </div>
          )}

          {/* Company snapshot */}
          <section className="grid grid-cols-2 gap-3 rounded-xl border border-[#e5e7eb] bg-white p-4 sm:grid-cols-3">
            <div>
              <p className="text-[12px] text-[#6b7280]">Company size</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#111111]">
                {job.companyHeadcountTotal
                  ? `${job.companyHeadcountTotal.toLocaleString()} employees`
                  : job.companyHeadcountRange || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#6b7280]">Employment type</p>
              <p className="mt-1 text-sm font-semibold text-[#111111] capitalize">
                {(job.employmentType || 'Intern').replace(/_/g, ' ')}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[12px] text-[#6b7280]">Company domain</p>
              {job.companyWebsite ? (
                <a
                  href={job.companyWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 block truncate font-mono text-sm font-semibold text-[#111111] underline underline-offset-4 hover:text-[#3f6212]"
                >
                  {job.companyDomain || job.companyWebsite} ↗
                </a>
              ) : (
                <p className="mt-1 truncate font-mono text-sm text-[#4b5563]">
                  {job.companyDomain || 'N/A'}
                </p>
              )}
            </div>
          </section>

          {job.companyIndustries?.length > 0 && (
            <section>
              <h3 className="mb-2 text-[13px] font-semibold text-[#4b5563]">
                Industries
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {job.companyIndustries.map((ind) => (
                  <span
                    key={ind}
                    className="rounded-[6px] border border-[#e5e7eb] bg-white px-2.5 py-1 text-xs font-medium text-[#4b5563]"
                  >
                    {ind}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Description */}
          <section className="space-y-4">
            <h3 className="text-[13px] font-semibold text-[#4b5563]">
              About the job
            </h3>
            {detailQuery.isLoading ? (
              <p className="text-sm text-[#6b7280]">Loading full job description...</p>
            ) : detailQuery.isError ? (
              <p className="text-sm text-rose-700">
                {getApiError(detailQuery.error).message}
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#bef264] bg-[#f7fee7] p-4 space-y-3">
                  <p className="text-[13px] font-semibold text-[#3f6212]">
                    Quick highlights
                  </p>
                  <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[#4b5563]">Role</dt>
                      <dd className="mt-0.5 font-semibold text-[#111111]">
                        {parsedDescription.highlights.role}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#4b5563]">Location</dt>
                      <dd className="mt-0.5 font-semibold text-[#111111]">
                        {parsedDescription.highlights.location}
                      </dd>
                    </div>
                    {parsedDescription.highlights.duration && (
                      <div>
                        <dt className="text-xs text-[#4b5563]">Duration</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-[#111111]">
                          {parsedDescription.highlights.duration}
                          {parsedDescription.highlights.conversionOffer &&
                            ' (PPO / FT conversion possible)'}
                        </dd>
                      </div>
                    )}
                    {!parsedDescription.highlights.duration &&
                      parsedDescription.highlights.conversionOffer && (
                        <div>
                          <dt className="text-xs text-[#4b5563]">Outcome</dt>
                          <dd className="mt-0.5 font-semibold text-[#3f6212]">
                            Full-time conversion possible
                          </dd>
                        </div>
                      )}
                    {parsedDescription.highlights.startDate && (
                      <div>
                        <dt className="text-xs text-[#4b5563]">Joining / start</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-[#111111]">
                          {parsedDescription.highlights.startDate}
                        </dd>
                      </div>
                    )}
                    {parsedDescription.highlights.compensation && (
                      <div>
                        <dt className="text-xs text-[#4b5563]">Compensation</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-[#3f6212]">
                          {parsedDescription.highlights.compensation}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {parsedDescription.highlights.skills.length > 0 && (
                    <div className="pt-1">
                      <p className="mb-1.5 text-xs text-[#4b5563]">Tech &amp; skills mentioned</p>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedDescription.highlights.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-[6px] border border-[#bef264] bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-[#111111]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {parsedDescription.sections.length > 0 ? (
                  <div className="space-y-5 rounded-xl border border-[#e5e7eb] bg-white p-5">
                    {parsedDescription.sections.map((section, idx) => (
                      <div
                        key={`${section.heading || 'intro'}-${idx}`}
                        className={idx > 0 ? 'border-t border-[#e5e7eb] pt-4' : ''}
                      >
                        {section.heading && (
                          <h4 className="mb-2 text-[15px] font-semibold text-[#111111]">
                            {section.heading}
                          </h4>
                        )}
                        {section.paragraphs.map((para, pIdx) => (
                          <p
                            key={pIdx}
                            className="mb-2.5 last:mb-0 text-[14px] leading-relaxed text-[#374151]"
                          >
                            {para}
                          </p>
                        ))}
                        {section.bullets.length > 0 && (
                          <ul className="mt-2 space-y-2 pl-4 list-disc text-[14px] leading-relaxed text-[#374151]">
                            {section.bullets.map((item, bIdx) => (
                              <li key={bIdx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#6b7280]">
                    No description provided for this posting. Use the listing link below to view full details.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e7eb] bg-white px-6 py-4">
          {job.url ? (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center rounded-[8px] border border-[#d1d5db] bg-white px-4 text-sm font-medium text-[#111111] transition-colors hover:bg-[#f3f4f6]"
            >
              View original listing ↗
            </a>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3">
            {job.isSaved ? (
              <>
                <span className="inline-flex h-10 items-center rounded-[8px] bg-[#d9f99d] px-3.5 text-sm font-semibold text-[#14532d]">
                  Saved to board ✓
                </span>
                <Link
                  to="/board"
                  className="text-sm font-semibold text-[#111111] underline underline-offset-4 hover:text-[#3f6212]"
                >
                  Open board →
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                disabled={saveJobMutation.isPending}
                className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#111111] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#262626] disabled:opacity-55 cursor-pointer"
              >
                {saveJobMutation.isPending ? 'Saving...' : 'Save to board'}
              </button>
            )}
          </div>
        </footer>
      </aside>
    </div>
  );
}
