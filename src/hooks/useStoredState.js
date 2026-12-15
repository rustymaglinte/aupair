import { useCallback, useState } from 'react';
import { readStored, writeStored } from '../utils/storage';

const read = (key, fallback) => (key == null ? fallback : readStored(key, fallback));

/**
 * useState that is remembered in this browser (localStorage).
 * Works without storage too (private mode, blocked site data): the value
 * lasts until the page closes. When `key` changes (another account), the
 * value stored under the new key is used. With a null key nothing is read or written.
 */
export function useStoredState(key, initialValue) {
  const [state, setState] = useState(() => ({ key, value: read(key, initialValue) }));

  let current = state;
  if (state.key !== key) {
    current = { key, value: read(key, initialValue) };
    setState(current);
  }

  const update = useCallback((next) => {
    if (key == null) return;
    setState((prev) => {
      const before = prev.key === key ? prev.value : readStored(key, null);
      const value = typeof next === 'function' ? next(before) : next;
      writeStored(key, value);
      return { key, value };
    });
  }, [key]);

  return [current.value, update];
}
