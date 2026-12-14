/**
 * Fake request helper for the sample-data phase.
 *
 * Every function in src/api/ returns a Promise shaped like a real backend
 * response, so pages never import from src/data/ directly. When a backend
 * exists, only the files in src/api/ change.
 */

// Artificial latency so loading states are visible during development.
// Tests and builds can override it with VITE_MOCK_DELAY_MS (e.g. 0).
const DEFAULT_DELAY_MS = Number(import.meta.env.VITE_MOCK_DELAY_MS ?? (import.meta.env.MODE === 'test' ? 0 : 400));

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Resolves with a deep copy of what `getData` returns (so callers can't
 * mutate the sample data), after a delay. If `getData` returns undefined the
 * request fails with a 404, like a missing record on a real server.
 */
export function mockRequest(getData, { delay = DEFAULT_DELAY_MS, signal } = {}) {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      try {
        const data = getData();
        if (data === undefined) {
          reject(new ApiError('Not found', 404));
          return;
        }
        resolve(structuredClone(data));
      } catch (err) {
        reject(err);
      }
    }, delay);

    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });
}
