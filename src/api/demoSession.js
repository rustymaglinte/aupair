/*
 * The demo "server's" view of who is signed in. Only modules in src/api/ may import
 * this; pages use getCurrentUser() in ./auth, which is async like a real request.
 * A real backend deletes this file.
 */
import { readStored, writeStored } from '../utils/storage';
import { ApiError } from './client';

export const ACCOUNTS_KEY = 'apc-accounts';
export const SESSION_KEY = 'apc-session';

export const readAccounts = () => {
  const list = readStored(ACCOUNTS_KEY, []);
  return Array.isArray(list) ? list : [];
};

export function sessionUser() {
  const session = readStored(SESSION_KEY);
  if (!session?.userId) return null;
  return readAccounts().find((a) => a.id === session.userId) ?? null;
}

export function requireUser() {
  const user = sessionUser();
  if (!user) throw new ApiError('Not signed in', 401);
  return user;
}

export const setSession = (userId) => writeStored(SESSION_KEY, userId ? { userId } : null);
