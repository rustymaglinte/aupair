import { useCallback, useState } from 'react';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

/**
 * useState that is remembered in this browser (localStorage).
 * Works without storage too (private mode, blocked site data): the value
 * just isn't kept after a reload.
 */
export function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => read(key, initialValue));

  const update = useCallback((next) => {
    setValue((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try { localStorage.setItem(key, JSON.stringify(resolved)); } catch { /* not critical */ }
      return resolved;
    });
  }, [key]);

  return [value, update];
}
