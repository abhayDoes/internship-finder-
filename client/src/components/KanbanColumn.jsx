import { Droppable } from '@hello-pangea/dnd';
import ApplicationCard from './ApplicationCard';

const STATUS_STYLES = {
  Saved: 'bg-slate-400',
  Applied: 'bg-sky-400',
  OA: 'bg-amber-400',
  Interview: 'bg-indigo-400',
  Offer: 'bg-emerald-400',
  Rejected: 'bg-rose-400',
};

export default function KanbanColumn({
  status,
  applications,
  isDragDisabled,
  onSelectApplication,
  onAddForStatus,
}) {
  const dotClass = STATUS_STYLES[status] || 'bg-slate-400';

  return (
    <section className="flex min-w-[260px] flex-1 flex-col rounded-2xl border border-slate-800/90 bg-slate-900/50">
      <header className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          <h2 className="text-sm font-semibold text-slate-100">{status}</h2>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-400">
            {applications.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddForStatus(status)}
          title={`Add to ${status}`}
          className="rounded-md px-1.5 py-0.5 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          +
        </button>
      </header>

      <Droppable droppableId={status} isDropDisabled={isDragDisabled}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 space-y-2.5 p-3 min-h-[260px] transition rounded-b-2xl ${
              snapshot.isDraggingOver ? 'bg-indigo-950/25' : ''
            }`}
          >
            {applications.length === 0 && !snapshot.isDraggingOver && (
              <p className="py-8 text-center text-xs text-slate-600">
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
