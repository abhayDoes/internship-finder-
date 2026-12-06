import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJobById, fetchJobs, saveJobToBoard } from '../api/jobsApi';
import { APPLICATIONS_QUERY_KEY } from './useApplications';

export const JOBS_QUERY_KEY = ['jobs'];

export function useJobs(filters) {
  return useQuery({
    queryKey: ['jobs', 'list', filters],
    queryFn: () => fetchJobs(filters),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });
}

export function useJobDetail(jobId) {
  return useQuery({
    queryKey: ['jobs', 'detail', jobId],
    queryFn: () => fetchJobById(jobId),
    enabled: Boolean(jobId),
    staleTime: 60 * 1000,
  });
}

export function useSaveJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveJobToBoard,
    onSuccess: (createdApplication, jobId) => {
      // Update the saved flag across any cached job lists and detail queries
      queryClient.setQueriesData({ queryKey: ['jobs', 'list'] }, (oldData) => {
        if (!oldData?.jobs) return oldData;
        return {
          ...oldData,
          jobs: oldData.jobs.map((job) =>
            job._id === jobId ? { ...job, isSaved: true } : job
          ),
        };
      });

      queryClient.setQueryData(['jobs', 'detail', jobId], (oldJob) =>
        oldJob ? { ...oldJob, isSaved: true } : oldJob
      );

      // Sync the Kanban board cache if already loaded
      queryClient.setQueryData(APPLICATIONS_QUERY_KEY, (prev) =>
        Array.isArray(prev) ? [...prev, createdApplication] : prev
      );
      queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
    },
  });
}
