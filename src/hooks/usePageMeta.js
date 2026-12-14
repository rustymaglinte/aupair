import { useEffect } from 'react';

const SITE = 'Au Pair Central';

/**
 * Sets the browser tab title and meta description for the current page.
 * Social-media previews can't see these (crawlers don't run JavaScript);
 * they use the static tags in index.html.
 */
export function usePageMeta(title, description) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : SITE;
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    }
  }, [title, description]);
}
