import { createContext, useContext } from 'react';

export const ShortlistContext = createContext(null);
export const SHORTLIST_TYPES = ['aupairs', 'families'];

/** { items: { aupairs: [ids], families: [ids] }, count, ready, isSaved(type, id), toggle(type, id), remove(type, id) } */
export const useShortlist = () => {
  const value = useContext(ShortlistContext);
  if (!value) throw new Error('useShortlist must be used inside <ShortlistProvider>');
  return value;
};
