import { beforeEach, describe, expect, it } from 'vitest';
import { clearDemoStorage } from './clearDemoStorage';

beforeEach(() => localStorage.clear());

describe('clearDemoStorage', () => {
  it('deletes the demo\'s personal data and nothing of anyone else\'s', () => {
    const keep = {
      'apc-language': '"fil"', 'apc-shortlist': '[]', 'apc-journey': '{}', 'apc-shortlist-real-member': '[]',
      'portfolio-theme': '"dark"', 'apc-other': '1', 'xapc-accounts': '1',
    };
    const remove = {
      'apc-accounts': JSON.stringify([{ id: 'demo-1', email: 'maria@example.com' }]), 'apc-session': '{"userId":"demo-1"}',
      'apc-storage-version': '2', 'apc-profile-draft-demo-1': '{}', 'apc-profile-published-demo-1': '{}', 'apc-messages-demo-1': '[]',
      'apc-shortlist-demo-1': '[]', 'apc-journey-demo-1': '{}', 'apc-shortlist-unclaimed': '[]',
    };
    for (const [key, value] of Object.entries({ ...keep, ...remove })) localStorage.setItem(key, value);
    clearDemoStorage();
    expect(Object.keys({ ...localStorage }).sort()).toEqual(Object.keys(keep).sort());
  });

  it('copes with an unreadable account list', () => {
    localStorage.setItem('apc-accounts', 'not json');
    localStorage.setItem('apc-messages-x', '[]');
    clearDemoStorage();
    expect(localStorage.length).toBe(0);
  });
});
