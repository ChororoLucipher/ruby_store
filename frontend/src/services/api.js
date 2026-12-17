const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

// Wraps fetch for the backend API: sends cookies, parses JSON,
// and throws an Error with the server's message on failure.
export async function apiRequest(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = body?.error?.message ?? `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return body?.data;
}
