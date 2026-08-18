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
    pagination: {
      page: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
    };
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
  ).not.toHaveCount(40);
  expect(
    await page.getByTestId('user-directory').locator('article').count(),
  ).toBeLessThan(24);
});

test('virtualized infinite scrolling preserves API order, resets conditions, and stops at the end', async ({
  page,
  request,
}) => {
  let usersRequestCount = 0;
  page.on('request', (outgoing) => {
    if (new URL(outgoing.url()).pathname === '/api/users') {
      usersRequestCount += 1;
    }
  });

  const firstResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('page') === '1',
  );
  await page.goto('/');
  const loadedPayloads: UsersPayload[] = [
    (await (await firstResponse).json()) as UsersPayload,
  ];
  await expect
    .poll(() =>
      page.getByTestId('user-directory').evaluate((list) => {
        const firstRow = list.querySelector('[role="listitem"]');
        if (!firstRow) return Number.POSITIVE_INFINITY;
        return Math.abs(
          firstRow.getBoundingClientRect().top -
            list.getBoundingClientRect().top,
        );
      }),
    )
    .toBeLessThan(2);

  for (let requestedPage = 2; requestedPage <= 3; requestedPage += 1) {
    const nextResponse = waitForUsers(
      page,
      (url) => url.searchParams.get('page') === String(requestedPage),
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    loadedPayloads.push((await (await nextResponse).json()) as UsersPayload);
    await expect(page.getByTestId('user-directory')).toHaveAttribute(
      'data-loaded-count',
      String(loadedPayloads.flatMap(({ data }) => data.users).length),
    );
  }

  const loadedIds = loadedPayloads.flatMap(({ data }) =>
    data.users.map(({ id }) => id),
  );
  expect(new Set(loadedIds).size).toBe(loadedIds.length);

  const expectedIds: number[] = [];
  for (let apiPage = 1; apiPage <= 3; apiPage += 1) {
    const apiResponse = await request.get(
      `/api/users?sort=first_name&direction=asc&page=${apiPage}&pageSize=40`,
    );
    expect(apiResponse.status()).toBe(200);
    const payload = (await apiResponse.json()) as UsersPayload;
    expectedIds.push(...payload.data.users.map(({ id }) => id));
  }
  expect(loadedIds).toEqual(expectedIds);

  const totalPages = loadedPayloads.at(-1)!.data.pagination.totalPages;
  for (let requestedPage = 4; requestedPage <= totalPages; requestedPage += 1) {
    const nextResponse = waitForUsers(
      page,
      (url) => url.searchParams.get('page') === String(requestedPage),
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    loadedPayloads.push((await (await nextResponse).json()) as UsersPayload);
  }

  await expect(page.getByText('You’ve reached the end.')).toBeVisible();
  const requestCountAtEnd = usersRequestCount;
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  expect(usersRequestCount).toBe(requestCountAtEnd);

  const loadedTotal = loadedPayloads.flatMap(({ data }) => data.users).length;
  const renderedCardCount = await page
    .getByTestId('user-directory')
    .locator('article')
    .count();
  expect(loadedTotal).toBeGreaterThanOrEqual(120);
  expect(renderedCardCount).toBeLessThan(24);
  expect(renderedCardCount).toBeLessThan(loadedTotal);

  const sortResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('sort') === 'age' &&
      url.searchParams.get('page') === '1',
  );
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('age');
  const sortPayload = (await (await sortResponse).json()) as UsersPayload;
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.getByTestId('user-directory').locator('[role="listitem"]').first(),
  ).toContainText(
    `${sortPayload.data.users[0]!.firstName} ${sortPayload.data.users[0]!.lastName}`,
  );

  const backResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('sort') === 'first_name' &&
      url.searchParams.get('page') === '1',
  );
  await page.goBack();
  const backPayload = (await (await backResponse).json()) as UsersPayload;
  await expect(page).toHaveURL('/');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByTestId('user-directory')).toHaveAttribute(
    'data-loaded-count',
    String(backPayload.data.users.length),
  );
  expect(backPayload.data.pagination.page).toBe(1);
  expect(backPayload.data.users).toHaveLength(40);
  await expect(
    page.getByTestId('user-directory').locator('[role="listitem"]').first(),
  ).toContainText(
    `${backPayload.data.users[0]!.firstName} ${backPayload.data.users[0]!.lastName}`,
  );
  await page.evaluate(() => window.scrollTo(0, 4_000));

  const searchResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('q') === 'Anne Marie' &&
      url.searchParams.get('page') === '1',
  );
  await page
    .getByRole('searchbox', { name: 'Search users' })
    .fill('Anne Marie');
  const searchPayload = (await (await searchResponse).json()) as UsersPayload;
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByTestId('user-directory')).toHaveAttribute(
    'data-loaded-count',
    String(searchPayload.data.users.length),
  );
  await expect(
    page.getByTestId(`user-card-${searchPayload.data.users[0]!.id}`),
  ).toBeVisible();

  const clearResponse = waitForUsers(
    page,
    (url) => !url.searchParams.has('q') && url.searchParams.get('page') === '1',
  );
  await page.getByRole('button', { name: 'Clear search' }).click();
  const clearPayload = (await (await clearResponse).json()) as UsersPayload;
  await expect(page.getByTestId('user-directory')).toHaveAttribute(
    'data-loaded-count',
    String(clearPayload.data.users.length),
  );

  await page.evaluate(() => window.scrollTo(0, 4_000));
  const filterResponse = waitForUsers(
    page,
    (url) =>
      url.searchParams.get('nationality') === 'Canadian' &&
      url.searchParams.get('page') === '1',
  );
  await page
    .getByRole('checkbox', { name: /^Canadian \(/ })
    .evaluate((checkbox: HTMLInputElement) => checkbox.click());
  const filterPayload = (await (await filterResponse).json()) as UsersPayload;
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.getByTestId('user-directory').locator('[role="listitem"]').first(),
  ).toContainText(
    `${filterPayload.data.users[0]!.firstName} ${filterPayload.data.users[0]!.lastName}`,
  );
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

test('loaded user details are modal, URL-neutral, and restore keyboard focus', async ({
  page,
}) => {
  let usersRequestCount = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/users')
      usersRequestCount += 1;
  });
  await page.goto('/');
  const card = page.getByRole('button', { name: /^View details for / }).first();
  await expect(card).toBeVisible();
  const urlBefore = page.url();
  const requestsBefore = usersRequestCount;

  await card.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { level: 3, name: 'Hobbies' }),
  ).toBeVisible();
  expect(page.url()).toBe(urlBefore);
  expect(usersRequestCount).toBe(requestsBefore);
  await expect(
    dialog.getByRole('button', { name: 'Close details' }),
  ).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(
    dialog.getByRole('button', { name: 'Close details' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(card).toBeFocused();
});

test('responsive filters use a mobile drawer and keep desktop filters inline', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByTestId('user-directory')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Directory filters' }),
  ).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.getByRole('button', { name: 'Filters' }).click();
  const drawer = page.getByRole('dialog', { name: 'Filter users' });
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(drawer).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters' })).toBeHidden();
  await expect(
    page.getByRole('complementary', { name: 'Directory filters' }),
  ).toBeVisible();
});

test('an initial server failure shows only the initial error and retries the real request', async ({
  page,
}) => {
  let attempts = 0;
  let injectFailure = true;
  await page.route('**/api/users?**', async (route) => {
    attempts += 1;
    if (injectFailure) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred.',
            requestId: 'e2e-initial-failure',
          },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/');
  const initialError = page.getByRole('alert');
  await expect(initialError).toContainText('An unexpected error occurred.');
  await expect(page.getByText('No users found')).not.toBeVisible();
  await expect(page.getByTestId('user-directory')).not.toBeVisible();

  const attemptsBeforeRetry = attempts;
  injectFailure = false;
  const retryResponse = waitForUsers(page);
  await initialError.getByRole('button', { name: 'Retry' }).click();
  expect((await retryResponse).status()).toBe(200);
  await expect(page.getByTestId('user-directory')).toBeVisible();
  expect(attempts).toBe(attemptsBeforeRetry + 1);
});

test('a page two failure preserves cards and retries only page two', async ({
  page,
}) => {
  let pageTwoAttempts = 0;
  await page.route('**/api/users?**', async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('page') === '2' && ++pageTwoAttempts === 1) {
      await route.fulfill({
        status: 500,
        contentType: 'text/plain',
        body: 'upstream unavailable',
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/');
  const directory = page.getByTestId('user-directory');
  await expect(directory).toHaveAttribute('data-loaded-count', '40');

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const laterError = page.getByRole('alert');
  await expect(laterError).toContainText('Unable to load the user directory.');
  await expect(directory).toHaveAttribute('data-loaded-count', '40');
  await expect(directory.locator('article').first()).toBeVisible();

  const retryResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('page') === '2',
  );
  await laterError
    .getByRole('button', { name: 'Retry loading more users' })
    .click();
  expect((await retryResponse).status()).toBe(200);
  await expect(directory).toHaveAttribute('data-loaded-count', '80');
  expect(pageTwoAttempts).toBe(2);
});

test('a delayed old search response cannot replace the final rapid search', async ({
  page,
}) => {
  let releaseOldRequest!: () => void;
  const oldRequestGate = new Promise<void>((resolve) => {
    releaseOldRequest = resolve;
  });
  let oldRequestStarted!: () => void;
  const oldRequestSeen = new Promise<void>((resolve) => {
    oldRequestStarted = resolve;
  });

  await page.route('**/api/users?**', async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('q') !== 'alice') {
      await route.continue();
      return;
    }

    const realResponse = await route.fetch();
    oldRequestStarted();
    await oldRequestGate;
    await route.fulfill({ response: realResponse }).catch(() => undefined);
  });

  await page.goto('/');
  await expect(page.getByTestId('user-directory')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search users' });
  await search.fill('alice');
  await oldRequestSeen;

  const finalResponse = waitForUsers(
    page,
    (url) => url.searchParams.get('q') === 'Anne Marie',
  );
  await search.fill('Anne Marie');
  expect((await finalResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\?q=Anne\+Marie$/);
  await expect(page.getByTestId('user-card-1')).toContainText(
    "Anne Marie O'Neil",
  );

  releaseOldRequest();
  await page.waitForTimeout(100);
  await expect(page).toHaveURL(/\?q=Anne\+Marie$/);
  await expect(page.getByTestId('user-card-1')).toContainText(
    "Anne Marie O'Neil",
  );
  await expect(page.getByText('ALICE McDonald')).not.toBeVisible();
});
