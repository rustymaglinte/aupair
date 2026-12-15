import { useCallback, useEffect, useState } from 'react';

/**
 * Runs an async API function and tracks its state.
 *
 *   const { data, error, loading, reload } = useApi((signal) => getCountries({ signal }), []);
 *
 * Re-runs when `deps` change (they must be JSON-serializable, e.g. ids or
 * filter objects). The previous request is aborted, so results never arrive
 * out of order. While reloading, the previous `data` stays available.
 */
export function useApi(request, deps) {
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const key = JSON.stringify([deps, attempt]);

  const [state, setState] = useState({ key, data: undefined, error: undefined, loading: true });

  // Inputs changed: switch to loading during render (React's recommended
  // alternative to resetting state inside the effect).
  if (state.key !== key) {
    setState({ key, data: state.data, error: undefined, loading: true });
  }

  useEffect(() => {
    const controller = new AbortController();

    // A reply after the inputs changed is ignored, even from a request that didn't stop.
    request(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data, error: undefined, loading: false }); },
      (error) => {
        if (error?.name === 'AbortError' || controller.signal.aborted) return;
        setState((s) => ({ key, data: s.data, error, loading: false }));
      },
    );

    return () => controller.abort();
    // `request` is usually an inline arrow; its inputs are covered by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data: state.data, error: state.error, loading: state.loading, reload };
}
