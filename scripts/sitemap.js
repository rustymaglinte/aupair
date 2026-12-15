import { SITE_URL } from '../src/config.js';
import { countries } from '../shared/src/countries.js';

// Public pages worth indexing. Sample profiles and stories are left out until real ones replace them
// (docs/VERIFY.md §7); account pages, sign-in and the shortlist are private or per-device.
const PAGES = ['', 'how-it-works', 'countries', 'journey', 'safety', 'au-pairs', 'families', 'stories', 'faq', 'about', 'contact'];

export function sitemapXml() {
  const paths = [...PAGES, ...countries.map((c) => `countries/${c.slug}`)];
  const urls = paths.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * Vite plugin: writes sitemap.xml into the build. (robots.txt only works at the domain root,
 * outside this app; docs/DEPLOY.md lists the lines to add there.)
 */
export function sitemapFile() {
  return {
    name: 'sitemap',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml() });
    },
  };
}
