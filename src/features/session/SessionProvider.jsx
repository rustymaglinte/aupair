import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, login, logout, register, updateAccount } from '../../api/auth';
import { SessionContext } from './sessionContext';

/** Holds the signed-in user (demo accounts saved in this browser). */
const SessionProvider = ({ children }) => {
  const [user, setUser] = useState(() => getCurrentUser());

  const signIn = useCallback(async (values) => {
    const signedIn = await login(values);
    setUser(signedIn);
    return signedIn;
  }, []);

  const signUp = useCallback(async (values) => {
    const created = await register(values);
    setUser(created);
    return created;
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  const updateUser = useCallback(async (changes) => {
    const updated = await updateAccount(changes);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(() => ({ user, signIn, signUp, signOut, updateUser }), [user, signIn, signUp, signOut, updateUser]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export default SessionProvider;
