import { Droppable } from '@hello-pangea/dnd';
import ApplicationCard from './ApplicationCard';

const STATUS_DOTS = {
  Saved: 'bg-[#6b7280]',
  Applied: 'bg-sky-500',
  OA: 'bg-amber-500',
  Interview: 'bg-[#65a30d]',
  Offer: 'bg-emerald-500',
  Rejected: 'bg-rose-500',
};

export default function KanbanColumn({
  status,
  applications,
  isDragDisabled,
  onSelectApplication,
  onAddForStatus,
}) {
  const dotClass = STATUS_DOTS[status] || 'bg-[#6b7280]';

  return (
    <section className="flex min-w-[260px] flex-1 flex-col rounded-xl border border-[#e5e7eb] bg-[#eef0f4]">
      <header className="flex items-center justify-between border-b border-[#e5e7eb] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} />
          <h2 className="text-[14px] font-semibold text-[#111111]">{status}</h2>
          <span className="rounded-full border border-[#e5e7eb] bg-white px-2 py-0.5 font-mono text-xs font-medium text-[#4b5563]">
            {applications.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddForStatus(status)}
          aria-label={`Add application to ${status}`}
          title={`Add to ${status}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-base font-medium text-[#6b7280] transition-colors hover:bg-white hover:text-[#111111] cursor-pointer"
        >
          +
        </button>
      </header>

      <Droppable droppableId={status} isDropDisabled={isDragDisabled}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 space-y-2.5 p-3 min-h-[280px] transition-colors rounded-b-xl ${
              snapshot.isDraggingOver ? 'bg-[#d9f99d]/35' : ''
            }`}
          >
            {applications.length === 0 && !snapshot.isDraggingOver && (
              <p className="py-10 text-center text-[13px] text-[#9ca3af]">
                Drop a card here or click +
              </p>
            )}

            {applications.map((app, index) => (
              <ApplicationCard
                key={app._id}
                application={app}
                index={index}
                isDragDisabled={isDragDisabled}
                onSelect={onSelectApplication}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
}
