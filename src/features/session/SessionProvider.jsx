import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrentUser, login, logout, onSessionChange, register, updateAccount, verifyEmail } from '../../api/auth';
import { claimGuestData } from './memberData';
import { SessionContext } from './sessionContext';

// How long sign-out waits for last saves before asking.
const SIGN_OUT_SAVE_MS = 2000;

/** Holds the signed-in user, from the server's session cookie, checked at start-up and when it may have changed. */
const SessionProvider = ({ children }) => {
  // `ended`: signed out or deleted here, on purpose. Account pages then go home, not to sign in.
  const [session, setSession] = useState({ user: null, loading: true, error: undefined, ended: false });
  // Counts changes, so a slow session check can't undo a newer sign-in or sign-out.
  const version = useRef(0);
  const signOutTasks = useRef(new Set());

  const setUser = useCallback((user, { ended = false } = {}) => {
    version.current += 1;
    setSession((current) => ({ user, loading: false, error: undefined, ended: user ? false : ended || current.ended }));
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

  /** Resolves { status: 'check_email' } whether or not the email is taken. Signs nobody in. */
  const signUp = useCallback((values) => register(values), []);

  /**
   * Confirms the email from its link (with the password) and signs in. Only here, never on an
   * ordinary sign-in, does a new account take what was saved on the device before signing up.
   */
  const confirmEmail = useCallback(async (values) => {
    const confirmed = await verifyEmail(values);
    claimGuestData(confirmed);
    setUser(confirmed);
    return confirmed;
  }, [setUser]);

  /** Runs `task` before the session ends (to save unfinished edits). Returns a function to cancel it. */
  const beforeSignOut = useCallback((task) => {
    const tasks = signOutTasks.current;
    tasks.add(task);
    return () => tasks.delete(task);
  }, []);

  /** Resolves false if something couldn't be saved (or took too long). */
  const saveBeforeSignOut = useCallback(async () => {
    const saves = [...signOutTasks.current].map((task) => task());
    if (!saves.length) return true;
    const tooSlow = new Promise((done) => setTimeout(() => done(false), SIGN_OUT_SAVE_MS));
    const all = Promise.all(saves).then((results) => !results.includes(false), () => false);
    return Promise.race([all, tooSlow]);
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null, { ended: true });
  }, [setUser]);

  /** The account is gone (deleted from settings): signed out here, on purpose. */
  const endSession = useCallback(() => setUser(null, { ended: true }), [setUser]);

  const userId = session.user?.id;
  const updateUser = useCallback(async (changes) => {
    try {
      const updated = await updateAccount(changes, { userId });
      setUser(updated);
      return updated;
    } catch (error) {
      // Another account signed in on this device meanwhile.
      if (error?.status === 409 || error?.status === 401) refresh();
      throw error;
    }
  }, [setUser, refresh, userId]);

  const value = useMemo(
    () => ({ ...session, refresh, signIn, signUp, confirmEmail, signOut, endSession, updateUser, beforeSignOut, saveBeforeSignOut }),
    [session, refresh, signIn, signUp, confirmEmail, signOut, endSession, updateUser, beforeSignOut, saveBeforeSignOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export default SessionProvider;
