/**
 * Per-device conveniences (shortlist, journey) are kept separately for each account,
 * so people sharing a device don't see each other's. Signed out, they use the plain key.
 */
import { readStored, writeStored } from '../../utils/storage';

export const SHORTLIST_KEY = 'apc-shortlist';
export const JOURNEY_KEY = 'apc-journey';

/**
 * The storage key for this session, or null while it isn't known whose data to use
 * (still loading, or the check failed): then nothing may be read or written.
 */
export function memberKey(key, { user, loading, error }) {
  if (user) return `${key}-${user.id}`;
  return loading || error ? null : key;
}

/**
 * A new account keeps what was saved before signing up. It is moved, not copied, so the
 * next person on the device starts empty. Signing in to an existing account doesn't take it.
 */
export function claimGuestData(user) {
  for (const key of [SHORTLIST_KEY, JOURNEY_KEY]) {
    const value = readStored(key);
    if (value == null) continue;
    // Delete the original only once the copy is safely stored.
    if (writeStored(`${key}-${user.id}`, value)) writeStored(key, null);
  }
}
