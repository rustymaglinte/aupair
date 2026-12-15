/*
 * The fetch client for the real server. Nothing imports src/api/http/ yet: the app switches
 * over in Backend Phase 5 (docs/BACKEND_PLAN.md).
 */
import { ApiError } from '../client.js';

export const API_BASE = '/aupaircentral/api';

/**
 * Sends JSON and resolves with the reply's JSON (undefined for 204, or an empty 202).
 * Rejects with ApiError: `status`, plus `code` and `fields` from the server.
 * `userId` names whose a write is (409 if someone else has signed in since).
 */
export async function request(method, path, { body, userId, signal, keepalive } = {}) {
  const headers = {};
  if (method !== 'GET') headers['content-type'] = 'application/json';
  if (userId) headers['x-apc-user'] = userId;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
    keepalive,
  });

  if (response.status === 204) return undefined;

  let data;
  let readable = true;
  try {
    const text = await response.text();
    // Accepted with nothing to say (a report). Any other empty reply isn't from our server.
    if (response.status === 202 && text === '') return undefined;
    data = JSON.parse(text);
  } catch {
    readable = false; // Not from our server: a proxy's error page, say.
  }
  if (response.ok && readable) return data;

  const error = new ApiError(data?.error?.message ?? 'Request failed', response.ok ? 502 : response.status);
  error.code = data?.error?.code;
  error.fields = data?.error?.fields;
  // Seconds to wait, on 429 and 503.
  error.retryAfter = Number(response.headers.get('retry-after')) || undefined;
  throw error;
}
