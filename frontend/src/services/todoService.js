import { apiRequest } from './api.js';

export const todoService = {
  getForList: (listId) => apiRequest(`/lists/${listId}/items/`),
  create: (listId, text) => apiRequest(`/lists/${listId}/items/`, {
    method: 'POST',
    body: { text },
  }),
  update: (id, changes) => apiRequest(`/items/${id}/`, { method: 'PATCH', body: changes }),
  remove: (id) => apiRequest(`/items/${id}/`, { method: 'DELETE' }),
};