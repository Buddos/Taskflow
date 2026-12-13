import { apiRequest } from './api.js';

export const authService = {
  register: (details) => apiRequest('/auth/register/', { method: 'POST', body: details }),
  login: (credentials) => apiRequest('/auth/login/', { method: 'POST', body: credentials }),
  logout: () => apiRequest('/auth/logout/', { method: 'POST' }),
  currentUser: () => apiRequest('/auth/me/'),
};