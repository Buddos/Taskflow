import { apiRequest } from './api.js';

export const adminService = {
  getUsers: () => apiRequest('/auth/users/'),
  deleteUser: (userId) => apiRequest(`/auth/users/${userId}/`, { method: 'DELETE' }),
};
