import { expect, test, type Page } from '@playwright/test';

interface UsersPayload {
  data: {
    users: Array<{
      id: number;
      firstName: string;
      lastName: string;
      nationality: string;
      hobbies: string[];
    }>;
    pagination: { total: number };
    facets: {
      nationalities: Array<{ value: string; count: number }>;
      hobbies: Array<{ value: string; count: number }>;
    };
  };
}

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

test('facet controls mirror the current API response order and counts', async ({
  page,
}) => {
  const usersResponse = waitForUsers(page);
  await page.goto('/');
  const payload = (await (await usersResponse).json()) as UsersPayload;

  const nationalityGroup = page.getByRole('group', { name: 'Nationalities' });
  const nationalityOptions = nationalityGroup.getByRole('checkbox');
  await expect(nationalityOptions).toHaveCount(
    Math.min(payload.data.facets.nationalities.length, 20),
  );
  for (const [index, facet] of payload.data.facets.nationalities.entries()) {
    await expect(nationalityOptions.nth(index)).toHaveAccessibleName(
      `${facet.value} (${facet.count})`,
    );
  }

  const hobbyGroup = page.getByRole('group', { name: 'Hobbies' });
  const hobbyOptions = hobbyGroup.getByRole('checkbox');
  await expect(hobbyOptions).toHaveCount(
    Math.min(payload.data.facets.hobbies.length, 20),
  );
  for (const [index, facet] of payload.data.facets.hobbies.entries()) {
    await expect(hobbyOptions.nth(index)).toHaveAccessibleName(
      `${facet.value} (${facet.count})`,
    );
  }
});

test('real directory filtering supports nationality OR, hobby AND, and three dimensions with AND', async ({
  page,
}) => {
  let usersResponse = waitForUsers(
    page,
    (url) => url.searchParams.getAll('nationality').length === 2,
  );
  await page.goto('/?nationality=Brazilian&nationality=Canadian');
  let payload = (await (await usersResponse).json()) as UsersPayload;
  expect(payload.data.pagination.total).toBeGreaterThan(0);
  expect(
    payload.data.users.every((user) =>
      ['Brazilian', 'Canadian'].includes(user.nationality),
    ),
  ).toBe(true);
  await expect(page.getByText('Nationality: Brazilian')).toBeVisible();
  await expect(page.getByText('Nationality: Canadian')).toBeVisible();

  usersResponse = waitForUsers(
    page,
    (url) => url.searchParams.getAll('hobby').length === 2,
  );
  await page.goto('/?hobby=Chess&hobby=Reading');
  payload = (await (await usersResponse).json()) as UsersPayload;
  expect(payload.data.pagination.total).toBeGreaterThan(0);
  expect(
    payload.data.users.every(
      (user) =>
        user.hobbies.includes('Chess') && user.hobbies.includes('Reading'),
    ),
  ).toBe(true);

  usersResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('q') === 'alice' &&
      url.searchParams.has('nationality', 'Canadian') &&
      url.searchParams.has('hobby', 'Reading'),
  );
  await page.goto('/?q=alice&nationality=Canadian&hobby=Reading');
  payload = (await (await usersResponse).json()) as UsersPayload;
  expect(payload.data.pagination.total).toBe(2);
  expect(
    payload.data.users.every(
      (user) =>
        `${user.firstName} ${user.lastName}`.toLowerCase().includes('alice') &&
        user.nationality === 'Canadian' &&
        user.hobbies.includes('Reading'),
    ),
  ).toBe(true);
});

test('unknown and zero-result selections remain removable and clear all preserves sorting', async ({
  page,
}) => {
  const emptyResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('nationality') === 'Atlantian' &&
      url.searchParams.get('hobby') === 'Moonwalking',
  );
  await page.goto(
    '/?q=nobody&nationality=Atlantian&hobby=Moonwalking&sort=age&direction=desc',
  );
  const payload = (await (await emptyResponse).json()) as UsersPayload;
  expect(payload.data.pagination.total).toBe(0);
  expect(payload.data.facets).toEqual({ nationalities: [], hobbies: [] });
  await expect(page.getByText('No users found')).toBeVisible();
  await expect(page.getByText('Nationality: Atlantian')).toBeVisible();
  await expect(page.getByText('Hobby: Moonwalking')).toBeVisible();

  const removeNationalityResponse = waitForUsers(
    page,
    (url) =>
      !url.searchParams.has('nationality') &&
      url.searchParams.get('hobby') === 'Moonwalking',
  );
  await page
    .getByRole('button', { name: 'Remove nationality Atlantian' })
    .click();
  expect((await removeNationalityResponse).status()).toBe(200);
  await expect(page).not.toHaveURL(/nationality=/);
  await expect(page.getByText('Hobby: Moonwalking')).toBeVisible();

  const clearResponse = waitForUsers(
    page,
    (url) =>
      !url.searchParams.has('q') &&
      !url.searchParams.has('nationality') &&
      !url.searchParams.has('hobby') &&
      url.searchParams.get('sort') === 'age' &&
      url.searchParams.get('direction') === 'desc',
  );
  await page.getByRole('button', { name: 'Clear all conditions' }).click();
  expect((await clearResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\?sort=age&direction=desc$/);
  await expect(
    page.getByRole('searchbox', { name: 'Search users' }),
  ).toHaveValue('');
  await expect(page.getByText('Selected filters')).not.toBeVisible();
});

test('case variants in repeated filter parameters canonicalize without duplicates', async ({
  page,
}) => {
  const usersResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('nationality') === 'canadian',
  );
  await page.goto(
    '/?nationality=canadian&nationality=CANADIAN&hobby=reading&hobby=READING',
  );
  expect((await usersResponse).status()).toBe(200);

  await expect(page).toHaveURL(/\?nationality=canadian&hobby=reading$/);
  expect(new URL(page.url()).searchParams.getAll('nationality')).toEqual([
    'canadian',
  ]);
  expect(new URL(page.url()).searchParams.getAll('hobby')).toEqual(['reading']);
  await expect(page.getByText('Nationality: canadian')).toBeVisible();
  await expect(page.getByText('Hobby: reading')).toBeVisible();
});
