import apiClient from './client';

export const APPLICATION_STATUSES = [
  'Saved',
  'Applied',
  'OA',
  'Interview',
  'Offer',
  'Rejected',
];

export async function fetchApplications() {
  const { data } = await apiClient.get('/applications');
  return data.applications;
}

export async function createApplication(payload) {
  const { data } = await apiClient.post('/applications', payload);
  return data.application;
}

export async function updateApplication(id, payload) {
  const { data } = await apiClient.patch(`/applications/${id}`, payload);
  return data.application;
}

export async function deleteApplication(id) {
  await apiClient.delete(`/applications/${id}`);
  return id;
}

export async function reorderApplications(items) {
  const { data } = await apiClient.patch('/applications/reorder', { items });
  return data.applications;
}

export async function addApplicationContact(applicationId, contact) {
  const { data } = await apiClient.post(`/applications/${applicationId}/contacts`, contact);
  return data.application;
}

export async function removeApplicationContact(applicationId, contactId) {
  const { data } = await apiClient.delete(
    `/applications/${applicationId}/contacts/${contactId}`
  );
  return data.application;
}
