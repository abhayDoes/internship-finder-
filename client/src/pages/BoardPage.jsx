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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Internship Pipeline
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {applications.length}{' '}
              {applications.length === 1 ? 'application' : 'applications'} tracked across 6 stages.
              {isFiltered && ' Clear search filter to drag cards.'}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter company or role..."
              aria-label="Filter applications"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:w-64"
            />
            <button
              type="button"
              onClick={() => openCreateModal('Saved')}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 cursor-pointer shrink-0"
            >
              + Add Application
            </button>
          </div>
        </div>

        {rollbackMessage && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            <span>{rollbackMessage}</span>
            <button
              type="button"
              onClick={() => setRollbackMessage('')}
              className="ml-4 text-xs font-medium text-rose-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 text-sm text-slate-400">
            Loading your applications...
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
            <p className="font-medium">{getApiError(error).message}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded-lg border border-rose-400/40 px-3 py-1.5 text-xs font-medium hover:bg-rose-500/20 cursor-pointer"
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
