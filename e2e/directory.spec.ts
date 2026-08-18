import { expect, test, type Page } from '@playwright/test';

function waitForUsers(
  page: Page,
  predicate: (url: URL) => boolean = () => true,
) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/users' &&
      response.request().method() === 'GET' &&
      predicate(url)
    );
  });
}

test('minimum directory slice', async ({ page }) => {
  const usersResponse = waitForUsers(page);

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

test('search keeps the complete value in the request and survives refresh and sharing', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('user-directory')).toBeVisible();

  const searchResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('q') === 'Anne Marie',
  );
  await page
    .getByRole('searchbox', { name: 'Search users' })
    .fill('Anne Marie');
  expect((await searchResponse).status()).toBe(200);

  await expect(page).toHaveURL(/\?q=Anne\+Marie$/);
  await expect(page.getByTestId('user-card-1')).toContainText(
    "Anne Marie O'Neil",
  );
  await expect(
    page.getByTestId('user-directory').locator('article'),
  ).toHaveCount(1);

  const refreshResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('q') === 'Anne Marie',
  );
  await page.reload();
  expect((await refreshResponse).status()).toBe(200);
  await expect(
    page.getByRole('searchbox', { name: 'Search users' }),
  ).toHaveValue('Anne Marie');

  const sharedUrl = page.url();
  const sharedPage = await context.newPage();
  const sharedResponse = waitForUsers(
    sharedPage,
    (url) => url.searchParams.get('q') === 'Anne Marie',
  );
  await sharedPage.goto(sharedUrl);
  expect((await sharedResponse).status()).toBe(200);
  await expect(sharedPage.getByTestId('user-card-1')).toBeVisible();
});

test('sort actions push history and Back restores the prior directory state', async ({
  page,
}) => {
  await page.goto('/?q=alice');
  await expect(page.getByTestId('user-directory')).toBeVisible();

  const ageResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('sort') === 'age',
  );
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('age');
  expect((await ageResponse).status()).toBe(200);

  const descendingResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('direction') === 'desc',
  );
  await page
    .getByRole('combobox', { name: 'Sort direction' })
    .selectOption('desc');
  expect((await descendingResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\?q=alice&sort=age&direction=desc$/);
  await expect(
    page.getByTestId('user-directory').locator('article').first(),
  ).toHaveAttribute('data-testid', 'user-card-2');

  await page.goBack();
  await expect(page).toHaveURL(/\?q=alice&sort=age$/);
  await expect(
    page.getByRole('searchbox', { name: 'Search users' }),
  ).toHaveValue('alice');
  await expect(
    page.getByRole('combobox', { name: 'Sort direction' }),
  ).toHaveValue('asc');
});

test('invalid and non-contract URL fields are repaired independently', async ({
  page,
}) => {
  const usersResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('q') === 'alice',
  );
  await page.goto('/?q=%20alice%20&sort=invalid&page=2&detail=3');

  expect((await usersResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\?q=alice$/);
  await expect(page.getByTestId('user-card-2')).toBeVisible();
  await expect(page.getByTestId('user-card-3')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
    'first_name',
  );
});

test('server rejects malformed query values at the HTTP boundary', async ({
  request,
}) => {
  const response = await request.get('/api/users?sort=invalid&q=alice');

  expect(response.status()).toBe(400);
  await expect(response.json()).resolves.toMatchObject({
    error: { code: 'INVALID_QUERY', fields: ['sort'] },
  });
});
