import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Filters stored in the URL query, so results survive reloads and can be shared.
 * schema: { [key]: string[] of allowed values | 'month' (YYYY-MM) | 'page' (2, 3…; page 1 is left out) }.
 * Unknown or invalid values are ignored. Changing any other filter goes back to the first page.
 */
export function useUrlFilters(schema) {
  const [params, setParams] = useSearchParams();

  const values = useMemo(() => {
    const result = {};
    for (const [key, allowed] of Object.entries(schema)) {
      const raw = params.get(key) ?? '';
      let valid;
      if (allowed === 'month') valid = /^\d{4}-\d{2}$/.test(raw);
      else if (allowed === 'page') valid = /^[1-9]\d{0,3}$/.test(raw) && raw !== '1';
      else valid = allowed.includes(raw);
      result[key] = valid ? raw : '';
    }
    return result;
  }, [params, schema]);

  const set = useCallback((key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    // A new page is a new place to be: Back returns to the previous one.
    setParams(next, { replace: key !== 'page' });
  }, [params, setParams]);

  const clear = useCallback((keep = []) => {
    const next = new URLSearchParams();
    for (const key of keep) if (params.get(key)) next.set(key, params.get(key));
    setParams(next, { replace: true });
  }, [params, setParams]);

  return { values, set, clear };
}

/** The next `count` months as YYYY-MM, starting next month. */
export function upcomingMonths(count = 12, from = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth() + 1 + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
