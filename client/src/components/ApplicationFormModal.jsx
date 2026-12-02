import { useEffect, useState } from 'react';
import { APPLICATION_STATUSES } from '../api/applicationsApi';
import { getApiError } from '../api/client';
import { useCompanyAutocomplete } from '../hooks/useCompanies';

function toDateInputValue(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export default function ApplicationFormModal({
  isOpen,
  initialStatus = 'Saved',
  application = null,
  onClose,
  onSubmit,
  onDelete,
  isSubmitting,
  isDeleting,
}) {
  const isEditing = Boolean(application);

  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [appliedDate, setAppliedDate] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data: autocompleteData, isFetching: isAutocompleting } =
    useCompanyAutocomplete(companyName, isOpen && showSuggestions);

  const suggestions = autocompleteData?.suggestions || [];

  useEffect(() => {
    if (!isOpen) return;
    setErrorState(null);
    setConfirmDelete(false);
    setShowSuggestions(false);

    if (application) {
      setCompanyName(application.companyName || '');
      setRole(application.role || '');
      setStatus(application.status || 'Saved');
      setAppliedDate(toDateInputValue(application.appliedDate));
      setJobUrl(application.jobUrl || '');
      setNotes(application.notes || '');
    } else {
      setCompanyName('');
      setRole('');
      setStatus(initialStatus);
      setAppliedDate('');
      setJobUrl('');
      setNotes('');
    }
  }, [isOpen, application, initialStatus]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);

    try {
      await onSubmit({
        companyName: companyName.trim(),
        role: role.trim(),
        status,
        appliedDate: appliedDate || null,
        jobUrl: jobUrl.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setErrorState(getApiError(err));
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setErrorState(null);
    try {
      await onDelete(application._id);
      onClose();
    } catch (err) {
      setErrorState(getApiError(err));
    }
  }

  function handleSelectSuggestion(name) {
    setCompanyName(name);
    setShowSuggestions(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="app-modal-title" className="text-lg font-semibold text-white">
            {isEditing ? 'Edit Application' : 'Add Application'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {errorState && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            <p className="font-medium">{errorState.message}</p>
            {errorState.errors.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs text-rose-300 space-y-0.5">
                {errorState.errors.map((item, idx) => (
                  <li key={`${item.field}-${idx}`}>{item.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="relative">
              <label htmlFor="app-company" className="block text-sm font-medium text-slate-300">
                Company *
              </label>
              <div className="relative mt-1">
                <input
                  id="app-company"
                  type="text"
                  required
                  autoComplete="off"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setShowSuggestions(false);
                    }
                  }}
                  onBlur={() => {
                    // Delay slightly so mousedown/click on a dropdown option fires first
                    setTimeout(() => setShowSuggestions(false), 150);
                  }}
                  placeholder="Start typing company..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                {isAutocompleting && (
                  <span className="absolute right-2.5 top-2.5 text-[11px] text-slate-400">
                    ...
                  </span>
                )}
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <ul
                  role="listbox"
                  className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-slate-700 bg-slate-950 py-1 shadow-xl"
                >
                  {suggestions.map((item) => (
                    <li key={item.name}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(item.name);
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-slate-200 hover:bg-indigo-600/20 hover:text-white cursor-pointer"
                      >
                        <span className="truncate">{item.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label htmlFor="app-role" className="block text-sm font-medium text-slate-300">
                Role *
              </label>
              <input
                id="app-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="SWE Intern"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-status" className="block text-sm font-medium text-slate-300">
                Stage
              </label>
              <select
                id="app-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-date" className="block text-sm font-medium text-slate-300">
                Applied Date
              </label>
              <input
                id="app-date"
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="app-url" className="block text-sm font-medium text-slate-300">
              Job Posting URL
            </label>
            <input
              id="app-url"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://company.com/careers/intern"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="app-notes" className="block text-sm font-medium text-slate-300">
              Notes
            </label>
            <textarea
              id="app-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral details, recruiter contact, interview prep..."
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {isEditing ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition cursor-pointer ${
                  confirmDelete
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'border border-rose-500/40 text-rose-300 hover:bg-rose-500/10'
                }`}
              >
                {isDeleting
                  ? 'Deleting...'
                  : confirmDelete
                    ? 'Confirm Delete'
                    : 'Delete'}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting
                  ? 'Saving...'
                  : isEditing
                    ? 'Save changes'
                    : 'Add application'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
