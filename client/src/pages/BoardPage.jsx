import { useMemo, useState } from 'react';
import { getApiError } from '../api/client';
import ApplicationFormModal from '../components/ApplicationFormModal';
import CompanyDetailDrawer from '../components/CompanyDetailDrawer';
import KanbanBoard from '../components/KanbanBoard';
import Navbar from '../components/Navbar';
import {
  computeReorderedBoard,
  useApplications,
  useCreateApplication,
  useDeleteApplication,
  useReorderApplications,
  useUpdateApplication,
} from '../hooks/useApplications';

export default function BoardPage() {
  const { data: applications = [], isLoading, isError, error, refetch } = useApplications();
  const createMutation = useCreateApplication();
  const updateMutation = useUpdateApplication();
  const deleteMutation = useDeleteApplication();

  const [searchQuery, setSearchQuery] = useState('');
  const [rollbackMessage, setRollbackMessage] = useState('');
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [modalState, setModalState] = useState({
    isOpen: false,
    initialStatus: 'Saved',
    application: null,
  });

  const reorderMutation = useReorderApplications({
    onRollback: (err) => {
      const { message } = getApiError(err);
      setRollbackMessage(`Move failed (${message}). Board reverted to previous state.`);
    },
  });

  const selectedApplication = useMemo(
    () => applications.find((app) => app._id === selectedApplicationId) || null,
    [applications, selectedApplicationId]
  );

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isFiltered = trimmedQuery.length > 0;

  const visibleApplications = useMemo(() => {
    if (!isFiltered) return applications;
    return applications.filter(
      (app) =>
        app.companyName.toLowerCase().includes(trimmedQuery) ||
        app.role.toLowerCase().includes(trimmedQuery)
    );
  }, [applications, isFiltered, trimmedQuery]);

  function openCreateModal(initialStatus = 'Saved') {
    setModalState({ isOpen: true, initialStatus, application: null });
  }

  function openEditModal(application) {
    setModalState({
      isOpen: true,
      initialStatus: application.status,
      application,
    });
  }

  function closeModal() {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  }

  function handleSelectCard(application) {
    setSelectedApplicationId(application._id);
  }

  function handleDragEnd(result) {
    if (isFiltered) return;

    const { source, destination } = result;
    const computed = computeReorderedBoard(applications, source, destination);
    if (!computed) return;

    setRollbackMessage('');
    reorderMutation.mutate({
      nextApplications: computed.nextApplications,
      items: computed.changedItems,
    });
  }

  async function handleModalSubmit(payload) {
    if (modalState.application) {
      await updateMutation.mutateAsync({
        id: modalState.application._id,
        payload,
      });
    } else {
      await createMutation.mutateAsync(payload);
    }
  }

  async function handleModalDelete(id) {
    await deleteMutation.mutateAsync(id);
    if (selectedApplicationId === id) {
      setSelectedApplicationId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#111111]">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8">
        <div className="ir-enter mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#111111]">
              Application board
            </h1>
            <p className="mt-1.5 text-[15px] text-[#4b5563]">
              <span className="font-mono font-semibold text-[#111111]">{applications.length}</span>{' '}
              {applications.length === 1 ? 'application' : 'applications'} tracked across six stages.
              {isFiltered && ' Clear search filter to drag cards.'}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter company or role..."
              aria-label="Filter applications"
              className="h-10 w-full rounded-[8px] border border-[#d1d5db] bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#9ca3af] focus:border-[#111111] focus:outline-none sm:w-64"
            />
            <button
              type="button"
              onClick={() => openCreateModal('Saved')}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[8px] bg-[#111111] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#262626] cursor-pointer"
            >
              Add application
            </button>
          </div>
        </div>

        {rollbackMessage && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between rounded-[8px] border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{rollbackMessage}</span>
            <button
              type="button"
              onClick={() => setRollbackMessage('')}
              className="ml-4 text-[13px] font-medium text-rose-700 hover:text-rose-950 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-[#e5e7eb] bg-white text-sm text-[#6b7280]">
            Loading your applications...
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-900">
            <p className="font-medium">{getApiError(error).message}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 h-9 rounded-[8px] border border-rose-300 bg-white px-4 text-xs font-medium text-rose-900 hover:bg-rose-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <KanbanBoard
            applications={visibleApplications}
            isDragDisabled={isFiltered}
            onDragEnd={handleDragEnd}
            onSelectApplication={handleSelectCard}
            onAddForStatus={openCreateModal}
          />
        )}
      </main>

      <CompanyDetailDrawer
        application={selectedApplication}
        onClose={() => setSelectedApplicationId(null)}
        onEdit={openEditModal}
      />

      <ApplicationFormModal
        isOpen={modalState.isOpen}
        initialStatus={modalState.initialStatus}
        application={modalState.application}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
        onDelete={handleModalDelete}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}
