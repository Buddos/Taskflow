import { apiRequest } from './api.js';

export const listService = {
  getAll: () => apiRequest('/lists/'),
  get: (id) => apiRequest(`/lists/${id}/`),
  create: (name) => apiRequest('/lists/', { method: 'POST', body: { name } }),
  rename: (id, name) => apiRequest(`/lists/${id}/`, { method: 'PATCH', body: { name } }),
  remove: (id) => apiRequest(`/lists/${id}/`, { method: 'DELETE' }),
};