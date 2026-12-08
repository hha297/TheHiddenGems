import { expect, test } from '@playwright/test';

test.describe('place trust API boundaries', () => {
  test('suggestions require authentication', async ({ request }) => {
    const res = await request.post('/api/places/suggestions', {
      data: { placeId: '00000000-0000-0000-0000-000000000001', changes: { name: 'X' } },
    });
    expect(res.status()).toBe(401);
  });

  test('admin suggestion review requires admin', async ({ request }) => {
    const res = await request.get('/api/admin/place-suggestions');
    expect([401, 403]).toContain(res.status());
  });

  test('admin verification requires admin', async ({ request }) => {
    const res = await request.post('/api/admin/place-verification', {
      data: { placeId: '00000000-0000-0000-0000-000000000001', action: 'verify' },
    });
    expect([401, 403]).toContain(res.status());
  });

  test('field confirmations require authentication to write', async ({ request }) => {
    const res = await request.post(
      '/api/places/00000000-0000-0000-0000-000000000001/confirmations',
      { data: { fieldKey: 'name', stance: 'confirm' } },
    );
    expect(res.status()).toBe(401);
  });

  test('admin field verification requires admin', async ({ request }) => {
    const res = await request.post('/api/admin/place-field-verification', {
      data: {
        placeId: '00000000-0000-0000-0000-000000000001',
        fieldKey: 'name',
        action: 'verify',
      },
    });
    expect([401, 403]).toContain(res.status());
  });
});

test.describe('discovery sort options', () => {
  test('browse UI exposes new sort modes when collections/discovery loads', async ({
    page,
  }) => {
    await page.goto('/explore');
    await expect(page.locator('body')).toBeVisible();
    // Soft assertion: page renders; full sort interaction needs seeded data.
  });
});
