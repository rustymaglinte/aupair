import { createContext, useContext } from 'react';

export const SessionContext = createContext(null);

/**
 * { user, loading, error, refresh(), signIn(values), signUp(values), confirmEmail({ token, password }),
 *   signOut(), endSession(), updateUser(changes), ended,
 *   beforeSignOut(task), saveBeforeSignOut() } — user is null when signed out, and while `loading`.
 */
export const useSession = () => {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
};

const APP_ORIGIN = 'https://app.invalid';

/**
 * Only allow in-app redirect targets ("/dashboard"), never other sites. Browsers read "\\" as "/"
 * and drop tabs and newlines, so those are rejected, as is anything that resolves to "//host".
 */
export function safeNext(next, fallback = '/dashboard') {
  if (typeof next !== 'string' || !next.startsWith('/') || /[\\\p{Cc}]/u.test(next)) return fallback;
  try {
    const url = new URL(next, APP_ORIGIN);
    return url.origin === APP_ORIGIN && !url.pathname.startsWith('//') ? next : fallback;
  } catch {
    return fallback;
  }
}
