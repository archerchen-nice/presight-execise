import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

async function expectNoSevereViolations(page: Page) {
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const severe = results.violations.filter(
    ({ impact }) => impact === 'serious' || impact === 'critical',
  );
  expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
}

for (const viewport of viewports) {
  test(`${viewport.name} directory and modal have no serious or critical axe violations`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByTestId('user-directory')).toBeVisible();
    await expectNoSevereViolations(page);

    if (viewport.name === 'mobile') {
      await page.getByRole('button', { name: 'Filters' }).click();
      await expect(
        page.getByRole('dialog', { name: 'Filter users' }),
      ).toBeVisible();
      await expectNoSevereViolations(page);
      await page.keyboard.press('Escape');
    }

    const card = page
      .getByRole('button', { name: /^View details for / })
      .first();
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoSevereViolations(page);
    await page.keyboard.press('Escape');
    await expect(card).toBeFocused();
  });
}

test('keyboard-only search, sort, filter, detail, close, and retry flow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByTestId('user-directory')).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search users' });
  await search.focus();
  await page.keyboard.type('alice');
  await expect(page).toHaveURL(/q=alice/);
  await expect(page.getByTestId('user-directory')).toBeVisible();

  const sort = page.getByRole('combobox', { name: 'Sort by' });
  await sort.focus();
  await expect(sort).toBeFocused();
  await sort.press('l');
  await expect(page).toHaveURL(/sort=last_name/);
  await expect(page.getByTestId('user-directory')).toBeVisible();

  const filters = page.getByRole('button', { name: 'Filters' });
  await filters.focus();
  await page.keyboard.press('Enter');
  const firstFilter = page
    .getByRole('dialog', { name: 'Filter users' })
    .getByRole('checkbox')
    .first();
  await firstFilter.focus();
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/nationality=/);
  await expect(
    page.getByRole('dialog', { name: 'Filter users' }),
  ).not.toBeVisible();
  await expect(filters).toBeFocused();

  const card = page.getByRole('button', { name: /^View details for / }).first();
  await card.focus();
  const urlBeforeDetails = page.url();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(page.url()).toBe(urlBeforeDetails);
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();

  await page.route('**/api/users**', (route) => route.abort('failed'));
  await search.focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('forced failure');
  const retry = page.getByRole('button', { name: 'Retry' });
  await expect(retry).toBeVisible();
  await page.unroute('**/api/users**');
  await retry.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).not.toBeVisible();
});
