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
          className={`rounded-[12px] border bg-white p-3.5 select-none cursor-pointer transition-all ${
            snapshot.isDragging
              ? 'border-[#111111] shadow-xl'
              : 'border-[#e5e7eb] hover:border-[#111111]/30 hover:shadow-md'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-[#111111]">
                {application.companyName}
              </h3>
              <p className="mt-0.5 truncate text-[13px] text-[#4b5563]">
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
                className="shrink-0 rounded-[6px] border border-[#e5e7eb] bg-[#f6f7f9] px-2 py-0.5 font-mono text-xs font-medium text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
              >
                Job ↗
              </a>
            )}
          </div>

          {application.notes && (
            <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#6b7280]">
              {application.notes}
            </p>
          )}

          {(appliedLabel || contactCount > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
              {appliedLabel && (
                <span className="rounded-[6px] border border-[#e5e7eb] bg-[#f6f7f9] px-2 py-0.5 text-[#4b5563]">
                  {appliedLabel}
                </span>
              )}
              {contactCount > 0 && (
                <span className="rounded-[6px] bg-[#d9f99d] px-2 py-0.5 font-medium text-[#14532d]">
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
