import { describe, expect, it } from 'vitest';
import { migrateDemoStorage } from './migrateDemoStorage';
import { readStored, writeStored } from '../utils/storage';

const saved = { aupairs: ['ap-001'], families: [] };
const setup = (ids, signedIn) => {
  writeStored('apc-accounts', ids.map((id) => ({ id })));
  if (signedIn) writeStored('apc-session', { userId: signedIn });
  writeStored('apc-shortlist', saved);
  migrateDemoStorage();
};

describe('migrateDemoStorage', () => {
  it("leaves a visitor's data in place", () => {
    setup([]);
    expect(readStored('apc-shortlist')).toEqual(saved);
  });

  it('gives it to the member signed in', () => {
    setup(['a', 'b'], 'b');
    expect(readStored('apc-shortlist-b')).toEqual(saved);
    expect(readStored('apc-shortlist')).toBeNull();
  });

  it('gives it to the only account', () => {
    setup(['a']);
    expect(readStored('apc-shortlist-a')).toEqual(saved);
  });

  it('sets it aside when the owner is unknown, so no new account inherits it', () => {
    setup(['a', 'b']);
    expect(readStored('apc-shortlist')).toBeNull();
    expect(readStored('apc-shortlist-unclaimed')).toEqual(saved);
  });

  it('runs only once', () => {
    setup(['a']);
    writeStored('apc-shortlist', { aupairs: ['ap-009'] });
    migrateDemoStorage();
    expect(readStored('apc-shortlist')).toEqual({ aupairs: ['ap-009'] });
  });
});
