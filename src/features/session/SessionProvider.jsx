import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrentUser, login, logout, onSessionChange, register, updateAccount } from '../../api/auth';
import { claimGuestData } from './memberData';
import { SessionContext } from './sessionContext';

/** Holds the signed-in user (demo accounts saved in this browser), loaded once at start-up. */
const SessionProvider = ({ children }) => {
  const [session, setSession] = useState({ user: null, loading: true, error: undefined });
  // Counts changes, so a slow session check can't undo a newer sign-in or sign-out.
  const version = useRef(0);

  const setUser = useCallback((user) => {
    version.current += 1;
    setSession({ user, loading: false, error: undefined });
  }, []);

  const refresh = useCallback(() => {
    version.current += 1;
    const started = version.current;
    return getCurrentUser().then(
      (user) => { if (started === version.current) setUser(user); },
      (error) => { if (started === version.current) setSession((s) => ({ ...s, loading: false, error })); },
    );
  }, [setUser]);

  useEffect(() => {
    refresh();
    return onSessionChange(refresh);
  }, [refresh]);

  const signIn = useCallback(async (values) => {
    const signedIn = await login(values);
    setUser(signedIn);
    return signedIn;
  }, [setUser]);

  const signUp = useCallback(async (values) => {
    const created = await register(values);
    claimGuestData(created);
    setUser(created);
    return created;
  }, [setUser]);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, [setUser]);

  const updateUser = useCallback(async (changes) => {
    const updated = await updateAccount(changes);
    setUser(updated);
    return updated;
  }, [setUser]);

  const value = useMemo(
    () => ({ ...session, refresh, signIn, signUp, signOut, updateUser }),
    [session, refresh, signIn, signUp, signOut, updateUser],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export default SessionProvider;
