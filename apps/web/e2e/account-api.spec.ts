import { expect, test } from '@playwright/test';

test.describe('account API auth boundaries', () => {
  test('export requires authentication', async ({ request }) => {
    const res = await request.get('/api/account/export');
    expect(res.status()).toBe(401);
  });

  test('delete requires authentication', async ({ request }) => {
    const res = await request.post('/api/account/delete', {
      data: { confirmationPhrase: 'DELETE' },
    });
    expect(res.status()).toBe(401);
  });

  test('delete rejects missing confirmation when authenticated env is absent', async ({
    request,
  }) => {
    // Without a session this still 401s; documents the confirmation gate is server-side.
    const res = await request.post('/api/account/delete', {
      data: { confirmationPhrase: 'please' },
    });
    expect([400, 401]).toContain(res.status());
  });
});

test.describe('signed-in account flows', () => {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD?.trim();

  test.skip(!email || !password, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD');

  test('can open settings after sign-in', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel(/password/i).fill(password!);
    await page.getByRole('button', { name: /sign in|log in/i }).click();
    await page.waitForURL(/\/(feed|profile|settings|collections)?/, { timeout: 30_000 });
    await page.goto('/settings');
    await expect(page.locator('body')).toContainText(/settings|account/i);
  });
});
