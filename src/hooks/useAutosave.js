import { useCallback, useEffect, useRef, useState } from 'react';

const RETRY_MS = 5000;

/**
 * Saves `value` shortly after it stops changing, and at once when the component
 * goes away, the tab is hidden or closed, or `flush()` is called.
 *
 * Saves run one at a time, except when leaving: then the newest value is sent at
 * once because there may be no later. If an older save then finishes last, the
 * newest is sent again. Failed saves retry, and closing the tab asks first.
 *
 * `save(value, { leaving })` may resolve with { persisted: false } if it won't outlast the page;
 * `leaving` is true when the page may be going away (send it with `keepalive`).
 * Returns { state: null | 'saving' | 'saved' | 'temporary' | 'error', flush },
 * where flush() resolves true once the newest value is saved, or false if it couldn't be.
 */
export function useAutosave(value, save, delay = 500) {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [initial] = useState(() => JSON.stringify(value));
  const latest = useRef({ value, save, snapshot: initial });
  const saved = useRef(initial); // null when what the server holds is uncertain
  const requests = useRef([]); // under way, oldest first

  const flush = useCallback(function send({ leaving = true } = {}) {
    const { value: current, save: saveNow, snapshot } = latest.current;
    const newest = requests.current.at(-1);
    if (newest && (newest.snapshot === snapshot || !leaving)) return newest.promise;
    if (!newest && snapshot === saved.current) return Promise.resolve(true);

    const request = { snapshot };
    requests.current.push(request);
    request.promise = saveNow(current, { leaving }).then(
      (result) => {
        const index = requests.current.indexOf(request);
        requests.current.splice(index, 1);
        // Finishing after a newer save means it may have overwritten that one.
        const outOfOrder = request.superseded === true;
        requests.current.slice(0, index).forEach((older) => { older.superseded = true; });
        saved.current = outOfOrder ? null : snapshot;
        if (requests.current.length) return requests.current.at(-1).promise;
        if (saved.current !== latest.current.snapshot) return send({ leaving: false });
        setState(result?.persisted === false ? 'temporary' : 'saved');
        return true;
      },
      () => {
        requests.current.splice(requests.current.indexOf(request), 1);
        // It may or may not have arrived.
        saved.current = null;
        if (!requests.current.length) setState('error');
        return false;
      },
    );
    return request.promise;
  }, []);

  const snapshot = JSON.stringify(value);
  useEffect(() => {
    const changed = snapshot !== latest.current.snapshot;
    latest.current = { value, save, snapshot };
    if (changed) setState('saving');
  }, [value, save, snapshot]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (snapshot === saved.current && !requests.current.length) setState((s) => (s === 'saving' ? 'saved' : s));
      else flush({ leaving: false });
    }, delay);
    return () => clearTimeout(timer);
  }, [snapshot, delay, flush, attempt]);

  useEffect(() => {
    if (state !== 'error') return undefined;
    const retry = setTimeout(() => { setState('saving'); setAttempt((n) => n + 1); }, RETRY_MS);
    const warn = (event) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => {
      clearTimeout(retry);
      window.removeEventListener('beforeunload', warn);
    };
  }, [state]);

  useEffect(() => {
    const leave = () => { flush(); };
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, [flush]);

  return { state, flush };
}
