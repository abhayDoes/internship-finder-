import { DragDropContext } from '@hello-pangea/dnd';
import { APPLICATION_STATUSES } from '../api/applicationsApi';
import { groupApplicationsByStatus } from '../hooks/useApplications';
import KanbanColumn from './KanbanColumn';

export default function KanbanBoard({
  applications,
  isDragDisabled,
  onDragEnd,
  onSelectApplication,
  onAddForStatus,
}) {
  const columns = groupApplicationsByStatus(applications);

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {APPLICATION_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            applications={columns[status] || []}
            isDragDisabled={isDragDisabled}
            onSelectApplication={onSelectApplication}
            onAddForStatus={onAddForStatus}
          />
        ))}
      </div>
    </DragDropContext>
  );
}
