import { Draggable } from '@hello-pangea/dnd';

function formatShortDate(dateValue) {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ApplicationCard({
  application,
  index,
  isDragDisabled,
  onSelect,
}) {
  const appliedLabel = formatShortDate(application.appliedDate);
  const contactCount = application.contacts?.length || 0;

  return (
    <Draggable
      draggableId={application._id}
      index={index}
      isDragDisabled={isDragDisabled}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onSelect(application)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(application);
            }
          }}
          className={`group rounded-xl border p-3.5 transition select-none cursor-pointer ${
            snapshot.isDragging
              ? 'border-indigo-400 bg-slate-800 shadow-2xl shadow-indigo-950/60 ring-1 ring-indigo-500/40'
              : 'border-slate-800 bg-slate-900 hover:border-slate-700 hover:bg-slate-800/80'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-white">
                {application.companyName}
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-300">
                {application.role}
              </p>
            </div>
            {application.jobUrl && (
              <a
                href={application.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title="Open job listing"
                className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-indigo-300"
              >
                Job ↗
              </a>
            )}
          </div>

          {application.notes && (
            <p className="mt-2 line-clamp-2 text-xs text-slate-400">
              {application.notes}
            </p>
          )}

          {(appliedLabel || contactCount > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              {appliedLabel && (
                <span className="rounded-md bg-slate-800 px-2 py-0.5">
                  Applied {appliedLabel}
                </span>
              )}
              {contactCount > 0 && (
                <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-indigo-300">
                  {contactCount} {contactCount === 1 ? 'contact' : 'contacts'}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Draggable>
  );
}
