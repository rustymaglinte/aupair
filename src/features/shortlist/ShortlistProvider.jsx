import { useCallback, useMemo } from 'react';
import { useStoredState } from '../../hooks/useStoredState';
import { useSession } from '../session/sessionContext';
import { memberKey, SHORTLIST_KEY } from '../session/memberData';
import { ShortlistContext } from './shortlistContext';

const EMPTY = { aupairs: [], families: [] };

/** Saved profiles, kept in this browser for each account. Newest saves come first. */
const ShortlistProvider = ({ children }) => {
  const key = memberKey(SHORTLIST_KEY, useSession());
  const [stored, setStored] = useStoredState(key, EMPTY);
  const ready = key !== null;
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
    items, ready, isSaved, toggle, remove, count: items.aupairs.length + items.families.length,
  }), [items, ready, isSaved, toggle, remove]);

  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
};

export default ShortlistProvider;
