import { expect, test } from '@playwright/test';

test('minimum directory slice', async ({ page }) => {
  const usersResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/users' &&
      response.request().method() === 'GET',
  );

  await page.goto('/');

  const response = await usersResponse;
  expect(response.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'User Directory', level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId('user-directory')).toBeVisible();
  await expect(page.getByTestId('user-card-2')).toContainText('alice McDonald');
  await expect(page.getByTestId('user-card-3')).toContainText('ALICE McDonald');
  await expect(
    page.getByTestId('user-directory').locator('article'),
  ).toHaveCount(40);
});
