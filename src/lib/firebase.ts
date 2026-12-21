import { getAuthToken, setAuthToken } from './api.ts';

/**
 * Offline-first compatibility shim replacing the legacy Firebase client SDK.
 * Preserves authFetch() and logOut() signatures across existing clinical/finance views
 * while routing 100% locally via HttpOnly cookies + in-memory JWT + CSRF header.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'DentalClinicOS');
  }
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}

export async function logOut(): Promise<void> {
  try {
    await authFetch('/api/v1/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors on logout
  }
  setAuthToken(null);
}
