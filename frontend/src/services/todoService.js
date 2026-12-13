import { apiRequest } from './api.js';

export const todoService = {
  getForList: (listId) => apiRequest(`/lists/${listId}/items/`),
  create: (listId, text, dueDate) => apiRequest(`/lists/${listId}/items/`, {
    method: 'POST',
    body: { text, ...(dueDate ? { due_date: dueDate } : {}) },
  }),
  update: (id, changes) => apiRequest(`/items/${id}/`, { method: 'PATCH', body: changes }),
  remove: (id) => apiRequest(`/items/${id}/`, { method: 'DELETE' }),
};