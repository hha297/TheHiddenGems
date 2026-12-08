import { expect, test } from '@playwright/test';

test.describe('public smoke', () => {
  test('home loads', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Hidden Gems/i);
  });

  test('sign-in and sign-up routes render', async ({ page }) => {
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/sign-up');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('collections discovery is reachable', async ({ page }) => {
    await page.goto('/collections');
    await expect(page.locator('body')).toBeVisible();
  });
});
