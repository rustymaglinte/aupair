import { expect, test } from '@playwright/test';

const ldJson = (page) => page.locator('script[type="application/ld+json"]').evaluateAll(
  (scripts) => scripts.map((s) => JSON.parse(s.textContent)),
);

test('every page describes the organization for search engines', async ({ page }) => {
  await page.goto('./about');
  const [site] = await ldJson(page);
  expect(site['@graph'].map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
});

test('the FAQ page lists its questions as structured data, in the chosen language', async ({ page }) => {
  await page.goto('./faq');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const faq = (await ldJson(page)).find((d) => d['@type'] === 'FAQPage');
  expect(faq.inLanguage).toBe('en');
  expect(faq.mainEntity[0]).toMatchObject({ '@type': 'Question', name: 'What is an au pair?' });
  expect(faq.mainEntity.length).toBe(await page.getByRole('main').getByRole('button').count());
});

test('the sitemap lists public pages and every country, but no private pages', async ({ request }) => {
  const xml = await (await request.get('./sitemap.xml')).text();
  expect(xml).toContain('<loc>https://rustymaglinte.com/aupaircentral/countries/denmark</loc>');
  expect(xml).toContain('<loc>https://rustymaglinte.com/aupaircentral/faq</loc>');
  expect(xml).not.toMatch(/dashboard|messages|login|shortlist/);
});
