import { useCallback, useMemo } from 'react';
import { useStoredState } from '../../hooks/useStoredState';
import { ShortlistContext } from './shortlistContext';

const EMPTY = { aupairs: [], families: [] };

/** Saved profiles, kept in this browser until accounts exist. Newest saves come first. */
const ShortlistProvider = ({ children }) => {
  const [stored, setStored] = useStoredState('apc-shortlist', EMPTY);
  // Guard against old or hand-edited storage.
  const items = useMemo(() => ({
    aupairs: Array.isArray(stored?.aupairs) ? stored.aupairs : [],
    families: Array.isArray(stored?.families) ? stored.families : [],
  }), [stored]);

  const isSaved = useCallback((type, id) => items[type].includes(id), [items]);

  const toggle = useCallback((type, id) => setStored((prev) => {
    const list = Array.isArray(prev?.[type]) ? prev[type] : [];
    const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
    return { ...EMPTY, ...prev, [type]: next };
  }), [setStored]);

  const remove = useCallback((type, id) => setStored((prev) => ({
    ...EMPTY, ...prev, [type]: (prev?.[type] ?? []).filter((x) => x !== id),
  })), [setStored]);

  const value = useMemo(() => ({
    items, isSaved, toggle, remove, count: items.aupairs.length + items.families.length,
  }), [items, isSaved, toggle, remove]);

  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
};

export default ShortlistProvider;
