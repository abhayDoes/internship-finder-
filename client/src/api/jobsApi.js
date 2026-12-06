import apiClient from './client';

export async function fetchJobs(filters = {}) {
  const params = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params[key] = value;
    }
  }

  const { data } = await apiClient.get('/jobs', { params });
  return data;
}

export async function fetchJobById(id) {
  const { data } = await apiClient.get(`/jobs/${id}`);
  return data.job;
}

export async function saveJobToBoard(id) {
  const { data } = await apiClient.post(`/jobs/${id}/save`);
  return data.application;
}
