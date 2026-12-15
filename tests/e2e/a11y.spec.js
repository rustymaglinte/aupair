import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Scroll-in animations fade content from transparent; scan the settled page.
test.use({ reducedMotion: 'reduce' });

const PUBLIC_PAGES = [
  '', 'how-it-works', 'about', 'faq', 'contact',
  'countries', 'countries/denmark', 'journey', 'safety',
  'au-pairs', 'au-pairs/ap-001', 'families', 'families/fam-huber',
  'shortlist', 'stories', 'stories/ana-denmark',
  'login', 'register', 'no-such-page',
  // The screens emailed links open, without their token (and check-email without an address).
  'check-email', 'verify-email', 'forgot-password', 'reset-password', 'confirm-email-change',
];

const ACCOUNT_PAGES = ['dashboard', 'profile/edit', 'messages', 'messages/c-maria'];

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

test('account pages have no detectable accessibility issues', async ({ page }) => {
  await page.goto('./register?role=aupair');
  await page.getByLabel('First name').fill('Maria');
  await page.getByLabel('Last name').fill('Santos');
  await page.getByLabel('Email').fill('maria@example.com');
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.waitForURL((url) => !url.pathname.endsWith('/register'));

  for (const path of ACCOUNT_PAGES) {
    await page.goto(`./${path}`);
    await expectNoViolations(page);
  }
});

test('a shortlist with saved profiles has no detectable accessibility issues', async ({ page }) => {
  await page.goto('./favicon.svg');
  await page.evaluate(() => localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: ['ap-001', 'gone'], families: ['fam-huber'] })));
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
