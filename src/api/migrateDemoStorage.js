/*
 * One-time upgrade of demo data saved before the shortlist and journey were kept per account.
 * Those keys may hold a member's data, so a new sign-up must not inherit them.
 * A real backend can delete this file.
 */
import { readAccounts, sessionUser } from './demoSession';
import { readStored, writeStored } from '../utils/storage';

const VERSION_KEY = 'apc-storage-version';
const VERSION = 2;
const SHARED_KEYS = ['apc-shortlist', 'apc-journey'];

export function migrateDemoStorage() {
  if (readStored(VERSION_KEY, 1) >= VERSION) return;
  const accounts = readAccounts();
  // With no accounts it can only be a visitor's, and stays where it is.
  if (accounts.length) {
    const owner = sessionUser() ?? (accounts.length === 1 ? accounts[0] : null);
    for (const key of SHARED_KEYS) {
      const value = readStored(key);
      if (value == null) continue;
      // Several accounts and nobody signed in: the owner is unknown, so it's set aside.
      let target = `${key}-unclaimed`;
      if (owner && readStored(`${key}-${owner.id}`) == null) target = `${key}-${owner.id}`;
      if (writeStored(target, value)) writeStored(key, null);
    }
  }
  writeStored(VERSION_KEY, VERSION);
}
