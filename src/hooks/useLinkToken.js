import { useEffect, useState } from 'react';

/**
 * The token of an emailed link (`#token=…`), read once. The fragment is removed from the address
 * bar at once, keeping the router's history state, so the token isn't left in history, a
 * bookmark or a screenshot. Never store it, log it or put it in a query.
 */
export function useLinkToken() {
  // Read before the effect below clears it; React keeps this through StrictMode's second mount.
  const [token] = useState(() => {
    const match = window.location.hash.match(/^#token=([^&]+)/);
    try {
      return match ? decodeURIComponent(match[1]) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
  }, []);
  return token;
}
