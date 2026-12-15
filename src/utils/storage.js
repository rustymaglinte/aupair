/*
 * JSON in localStorage, with a fallback in memory when the browser blocks or
 * rejects writes (private mode, blocked site data, full storage): values then
 * last until the page closes instead of being lost at once.
 */
const unsaved = new Map();

export function readStored(key, fallback = null) {
  if (unsaved.has(key)) return unsaved.get(key) ?? fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) ?? fallback);
  } catch {
    return fallback;
  }
}

/** Writes a value; null removes it. Returns false if it will only last until the page closes. */
export function writeStored(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    unsaved.delete(key);
    return true;
  } catch {
    unsaved.set(key, value ?? null);
    return false;
  }
}

/** For tests: forget what couldn't be saved. */
export const resetUnsaved = () => unsaved.clear();
