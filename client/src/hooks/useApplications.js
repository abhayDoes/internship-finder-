import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  APPLICATION_STATUSES,
  addApplicationContact,
  createApplication,
  deleteApplication,
  fetchApplications,
  removeApplicationContact,
  reorderApplications,
  updateApplication,
} from '../api/applicationsApi';

export const APPLICATIONS_QUERY_KEY = ['applications'];

/**
 * Groups a flat applications list into ordered status columns.
 */
export function groupApplicationsByStatus(applications = []) {
  const grouped = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, []]));

  for (const app of applications) {
    if (grouped[app.status]) {
      grouped[app.status].push(app);
    }
  }

  for (const status of APPLICATION_STATUSES) {
    grouped[status].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  return grouped;
}

/**
 * Pure helper that computes the next board state and minimal reorder payload
 * after a @hello-pangea/dnd drag finishes.
 */
export function computeReorderedBoard(applications, source, destination) {
  if (!destination) return null;
  if (
    source.droppableId === destination.droppableId &&
    source.index === destination.index
  ) {
    return null;
  }

  const columns = groupApplicationsByStatus(applications);
  const sourceCol = [...columns[source.droppableId]];
  const [moved] = sourceCol.splice(source.index, 1);
  if (!moved) return null;

  const isSameColumn = source.droppableId === destination.droppableId;
  const destCol = isSameColumn ? sourceCol : [...columns[destination.droppableId]];

  const updatedMoved = {
    ...moved,
    status: destination.droppableId,
  };
  destCol.splice(destination.index, 0, updatedMoved);

  // Re-index order values in affected column(s)
  const changedItems = [];
  const nextColumns = { ...columns };

  if (isSameColumn) {
    nextColumns[source.droppableId] = destCol.map((item, idx) => {
      const next = { ...item, order: idx };
      changedItems.push({ id: next._id, status: next.status, order: idx });
      return next;
    });
  } else {
    nextColumns[source.droppableId] = sourceCol.map((item, idx) => {
      const next = { ...item, order: idx };
      changedItems.push({ id: next._id, status: next.status, order: idx });
      return next;
    });
    nextColumns[destination.droppableId] = destCol.map((item, idx) => {
      const next = { ...item, order: idx };
      changedItems.push({ id: next._id, status: next.status, order: idx });
      return next;
    });
  }

  const nextApplications = APPLICATION_STATUSES.flatMap((status) => nextColumns[status]);
  return { nextApplications, changedItems };
}

export function useApplications() {
  return useQuery({
    queryKey: APPLICATIONS_QUERY_KEY,
    queryFn: fetchApplications,
  });
}

export function useCreateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createApplication,
    onSuccess: (created) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev = []) => [...prev, created]);
    },
  });
}

export function useUpdateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => updateApplication(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev = []) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
    },
  });
}

export function useDeleteApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteApplication,
    onSuccess: (deletedId) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev = []) =>
        prev.filter((item) => item._id !== deletedId)
      );
    },
  });
}

/**
 * Moves/reorders cards optimistically in the TanStack Query cache
 * and rolls back to the previous snapshot if the API request fails.
 */
export function useReorderApplications({ onRollback } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ items }) => reorderApplications(items),
    onMutate: async ({ nextApplications }) => {
      await queryClient.cancelQueries({ queryKey: APPLICATIONS_QUERY_KEY });
      const previous = queryClient.getQueryData(APPLICATIONS_QUERY_KEY);
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, nextApplications);
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(APPLICATIONS_QUERY_KEY, context.previous);
      }
      if (onRollback) {
        onRollback(err);
      }
    },
    onSuccess: (serverApplications) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, serverApplications);
    },
  });
}

export function useAddContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ applicationId, contact }) =>
      addApplicationContact(applicationId, contact),
    onSuccess: (updatedApplication) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev = []) =>
        prev.map((item) =>
          item._id === updatedApplication._id ? updatedApplication : item
        )
      );
    },
  });
}

export function useRemoveContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ applicationId, contactId }) =>
      removeApplicationContact(applicationId, contactId),
    onSuccess: (updatedApplication) => {
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev = []) =>
        prev.map((item) =>
          item._id === updatedApplication._id ? updatedApplication : item
        )
      );
    },
  });
}
