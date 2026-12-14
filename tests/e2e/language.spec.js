import { expect, test } from '@playwright/test';

test('language switch translates the navbar and footer and survives a reload', async ({ page, isMobile }) => {
  await page.goto('./');
  const openMenu = async () => {
    if (isMobile) await page.getByRole('button', { name: /Open menu|Buksan ang menu/ }).click();
  };

  await openMenu();
  await page.getByRole('button', { name: 'Filipino', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  if (isMobile) await page.keyboard.press('Escape');

  await expect(page.getByText('Tuklasin ang mundo, maging bahagi ng isang pamilya.')).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  await openMenu();
  await expect(page.getByRole('link', { name: 'MAG-LOGIN', exact: true })).toBeVisible();
});
