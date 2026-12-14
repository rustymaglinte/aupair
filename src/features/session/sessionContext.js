import { createContext, useContext } from 'react';

export const SessionContext = createContext(null);

/** { user, signIn(values), signUp(values), signOut(), updateUser(changes) } — user is null when signed out. */
export const useSession = () => {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
};

/** Only allow in-app redirect targets ("/dashboard"), never other sites. */
export const safeNext = (next, fallback = '/dashboard') =>
  typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
