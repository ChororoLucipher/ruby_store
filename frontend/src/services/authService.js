import { apiRequest } from './api.js';

export async function login({ email, password, remember }) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password, remember },
  });
  return data.user;
}

export async function getCurrentUser() {
  const data = await apiRequest('/auth/me');
  return data.user;
}

export function logout() {
  return apiRequest('/auth/logout', { method: 'POST' });
}

export function requestPasswordReset(email) {
  return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword({ accessToken, password }) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { accessToken, password },
  });
}
