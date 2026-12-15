import AxeBuilder from '@axe-core/playwright';
import { createMember, expect, newApi, publishProfile, test } from './fixtures.js';

// Scroll-in animations fade content from transparent; scan the settled page.
test.use({ reducedMotion: 'reduce' });

const PUBLIC_PAGES = [
  '', 'how-it-works', 'about', 'faq', 'contact',
  'countries', 'countries/denmark', 'journey', 'safety',
  'au-pairs', 'families',
  'shortlist', 'stories', 'stories/ana-denmark',
  'login', 'register', 'no-such-page',
  // The screens emailed links open, without their token (and check-email without an address).
  'check-email', 'verify-email', 'forgot-password', 'reset-password', 'confirm-email-change',
];

const ACCOUNT_PAGES = ['dashboard', 'profile/edit', 'messages', 'settings'];

async function expectNoViolations(page) {
  // Scan the loaded page, not its loading state.
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).not.toHaveText(/Loading/);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  // AXE_DEBUG=1 adds each element's HTML and axe's explanation.
  const describe = (n) => n.target.join(' ') + (process.env.AXE_DEBUG ? `\n${n.html}\n${n.failureSummary}` : '');
  const summary = violations.map((v) => `${v.id}: ${v.nodes.map(describe).join(', ')}`);
  expect(summary).toEqual([]);
}

for (const path of PUBLIC_PAGES) {
  test(`/${path} has no detectable accessibility issues`, async ({ page }) => {
    await page.goto(`./${path}`);
    await expectNoViolations(page);
  });
}

/** An au pair and a family with published profiles, made in another browser. */
async function profiles(playwright) {
  const api = await newApi(playwright);
  const aupair = await publishProfile(api, await createMember(api));
  await api.post('./api/auth/logout', { data: {}, headers: { origin: 'http://localhost:4321' } });
  const family = await publishProfile(api, await createMember(api, { role: 'family', lastName: 'Lindqvist' }));
  await api.dispose();
  return { aupair, family };
}

test('profile pages have no detectable accessibility issues, a family\'s as a visitor sees it too', async ({ page, playwright }) => {
  const { aupair, family } = await profiles(playwright);
  for (const path of [`au-pairs/${aupair.id}`, `families/${family.id}`]) {
    await page.goto(`./${path}`);
    await expectNoViolations(page);
  }
});

test('account pages have no detectable accessibility issues', async ({ page }) => {
  await createMember(page.request);

  for (const path of ACCOUNT_PAGES) {
    await page.goto(`./${path}`);
    await expectNoViolations(page);
  }
});

test('a shortlist with saved profiles has no detectable accessibility issues', async ({ page, playwright }) => {
  const { aupair, family } = await profiles(playwright);
  await page.goto('./favicon.svg');
  await page.evaluate((saved) => localStorage.setItem('apc-shortlist', JSON.stringify(saved)), { aupairs: [aupair.id, 'gone'], families: [family.id] });
  await page.goto('./shortlist');
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(2);
  await expectNoViolations(page);
});

test('the skip link is the first tab stop and jumps to the content', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard navigation is a desktop concern');
  await page.goto('./faq');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test('following a link moves focus to the new page', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('contentinfo').getByRole('link', { name: 'FAQ' }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.getByRole('main')).toBeFocused();
});
