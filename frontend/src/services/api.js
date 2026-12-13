const API_ROOT = '/api';

function getCsrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('csrftoken='));
  return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : '';
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const upperMethod = method.toUpperCase();
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(upperMethod)) {
    if (!getCsrfToken()) {
      const csrfResponse = await fetch(`${API_ROOT}/auth/csrf/`, { credentials: 'include' });
      if (!csrfResponse.ok) {
        throw new Error(`Unable to initialise CSRF protection (${csrfResponse.status}).`);
      }
    }
    const csrfToken = getCsrfToken();
    if (!csrfToken) throw new Error('The server did not provide a CSRF token.');
    headers['X-CSRFToken'] = csrfToken;
  }

  const response = await fetch(`${API_ROOT}${path}`, {
    method: upperMethod,
    credentials: 'include',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.detail
      || Object.values(data).flat().filter(Boolean).join(' ')
      || `Request failed (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}