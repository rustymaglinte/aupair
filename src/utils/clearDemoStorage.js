/*
 * The demo kept accounts, drafts, profiles and messages in this browser. They are personal data,
 * on an origin the portfolio shares, so they are deleted once the app uses the server. Only these
 * exact keys and prefixes: the portfolio uses the same storage. The language, the shortlist and
 * the journey stay, except the copies kept for demo accounts.
 */
const EXACT = ['apc-accounts', 'apc-session', 'apc-storage-version', 'apc-shortlist-unclaimed', 'apc-journey-unclaimed'];
const PREFIXES = ['apc-profile-draft-', 'apc-profile-published-', 'apc-messages-'];

export function clearDemoStorage() {
  try {
    let ids = [];
    try {
      ids = (JSON.parse(localStorage.getItem('apc-accounts')) ?? []).map((account) => account?.id).filter((id) => typeof id === 'string');
    } catch { /* unreadable: nothing to match */ }
    const doomed = new Set([...EXACT, ...ids.flatMap((id) => [`apc-shortlist-${id}`, `apc-journey-${id}`])]);
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (doomed.has(key) || PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
    }
  } catch { /* storage blocked: there is nothing to clear */ }
}
