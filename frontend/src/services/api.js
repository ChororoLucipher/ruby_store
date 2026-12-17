const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

// An error from the backend, carrying the HTTP status and error code.
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Wraps fetch for the backend API: sends cookies, parses JSON,
// and throws an ApiError with the server's message on failure.
export async function apiRequest(path, { headers, body, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Can't reach the server. Check your connection and try again.",
      0,
      'NETWORK',
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message = payload?.error?.message ?? 'Something went wrong. Try again.';
    throw new ApiError(message, response.status, payload?.error?.code);
  }

  return payload?.data;
}
