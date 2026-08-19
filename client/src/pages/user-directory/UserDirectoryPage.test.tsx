import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserDirectoryPage } from './UserDirectoryPage';

const user = {
  id: 3,
  avatar: 'https://example.com/avatars/3.png',
  firstName: 'ALICE',
  lastName: 'McDonald',
  age: 35,
  nationality: 'Canadian',
  hobbies: ['Chess', 'Reading'],
};

function payload(
  users: (typeof user)[],
  options: {
    facets?: {
      nationalities: { value: string; count: number }[];
      hobbies: { value: string; count: number }[];
    };
    query?: Partial<{
      q: string;
      nationalities: string[];
      hobbies: string[];
      sort: 'first_name' | 'last_name' | 'age' | 'nationality';
      direction: 'asc' | 'desc';
    }>;
  } = {},
) {
  return {
    data: {
      users,
      pagination: {
        page: 1,
        pageSize: 40,
        total: users.length,
        totalPages: users.length === 0 ? 0 : 1,
        hasNextPage: false,
      },
      query: {
        q: '',
        nationalities: [],
        hobbies: [],
        sort: 'first_name',
        direction: 'asc',
        ...options.query,
      },
      facets: options.facets ?? { nationalities: [], hobbies: [] },
    },
  };
}

function response(
  users: (typeof user)[],
  status = 200,
  options?: Parameters<typeof payload>[1],
): Response {
  return new Response(
    JSON.stringify(
      status === 200
        ? payload(users, options)
        : { error: { code: 'INTERNAL_ERROR', message: 'Please try again.' } },
    ),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

function filterDictionaryResponse(): Response {
  return new Response(
    JSON.stringify({
      data: {
        nationalities: ['Brazilian', 'Canadian', 'Japanese'],
        hobbies: ['Chess', 'Reading', 'Sailing'],
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function isFilterDictionaryRequest(input: string | URL | Request) {
  return String(input) === '/api/dictionary/filter';
}

function renderPage(initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<UserDirectoryPage />, { wrapper });
}

afterEach(() => vi.unstubAllGlobals());

describe('UserDirectoryPage', () => {
  it('groups searchable multi-select filters with search and sort controls', async () => {
    const fetcher = vi.fn((input: string | URL | Request) => {
      if (isFilterDictionaryRequest(input))
        return Promise.resolve(filterDictionaryResponse());
      return Promise.resolve(
        response([user], 200, {
          facets: {
            nationalities: [{ value: 'Canadian', count: 12 }],
            hobbies: [{ value: 'Chess', count: 8 }],
          },
        }),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    const interaction = userEvent.setup();

    renderPage();
    const controls = screen.getByRole('region', {
      name: 'Directory controls',
    });
    expect(
      within(controls).getByRole('searchbox', { name: 'Search users' }),
    ).toBeVisible();
    const nationalities = await within(controls).findByRole('combobox', {
      name: 'Nationalities',
    });
    expect(
      within(controls).getByRole('combobox', { name: 'Hobbies' }),
    ).toBeVisible();
    expect(
      within(controls).getByRole('combobox', { name: 'Sort by' }),
    ).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Filter users' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();

    await interaction.click(nationalities);
    await interaction.click(screen.getByRole('option', { name: 'Canadian' }));
    await waitFor(() =>
      expect(
        fetcher.mock.calls.some(([url]) =>
          String(url).includes('nationality=Canadian'),
        ),
      ).toBe(true),
    );
    expect(within(controls).getByText('Nationality: Canadian')).toBeVisible();
    const sidebar = screen.getByRole('complementary', {
      name: 'Top filters for current results',
    });
    expect(within(sidebar).getByText('Canadian')).toBeVisible();
    expect(within(sidebar).getByText('12')).toBeVisible();
    expect(within(sidebar).queryByRole('button')).not.toBeInTheDocument();

    await interaction.click(screen.getByRole('option', { name: 'Brazilian' }));
    await waitFor(() =>
      expect(
        fetcher.mock.calls.some(([url]) => {
          const requestUrl = new URL(String(url), 'http://localhost');
          return (
            requestUrl.searchParams
              .getAll('nationality')
              .includes('Canadian') &&
            requestUrl.searchParams.getAll('nationality').includes('Brazilian')
          );
        }),
      ).toBe(true),
    );
    expect(screen.getByText('1 of 1 users')).toBeVisible();
    expect(screen.getByText('Page 1 of 1')).toBeVisible();
  });

  it('shows a retry when the filter dictionary cannot be loaded', async () => {
    let dictionaryAttempts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        if (!isFilterDictionaryRequest(input)) {
          return Promise.resolve(response([user]));
        }
        dictionaryAttempts += 1;
        return Promise.resolve(
          dictionaryAttempts === 1
            ? new Response(
                JSON.stringify({
                  error: { code: 'INTERNAL_ERROR', message: 'Failed' },
                }),
                {
                  status: 500,
                  headers: { 'Content-Type': 'application/json' },
                },
              )
            : filterDictionaryResponse(),
        );
      }),
    );
    const interaction = userEvent.setup();

    renderPage();
    const error = await screen.findByRole('alert', {
      name: 'Filter options unavailable',
    });
    await interaction.click(
      within(error).getByRole('button', { name: 'Retry filter options' }),
    );

    const nationalities = screen.getByRole('combobox', {
      name: 'Nationalities',
    });
    await interaction.click(nationalities);
    await interaction.type(nationalities, 'jap');
    expect(
      await screen.findByRole('option', { name: 'Japanese' }),
    ).toBeVisible();
    expect(dictionaryAttempts).toBe(2);
  });

  it('renders labeled search and sort controls with the URL state', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        Promise.resolve(
          isFilterDictionaryRequest(input)
            ? filterDictionaryResponse()
            : response([user]),
        ),
      ),
    );

    renderPage('/?q=alice&sort=age&direction=desc');

    expect(screen.getByRole('searchbox', { name: 'Search users' })).toHaveValue(
      'alice',
    );
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
      'age',
    );
    expect(
      screen.getByRole('combobox', { name: 'Sort direction' }),
    ).toHaveValue('desc');
    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
  });

  it('shows loading feedback before rendering fetched user cards', async () => {
    let resolveRequest!: (value: Response) => void;
    const request = new Promise<Response>((resolve) => {
      resolveRequest = resolve;
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        isFilterDictionaryRequest(input)
          ? Promise.resolve(filterDictionaryResponse())
          : request,
      ),
    );

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');

    resolveRequest(response([user]));

    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
    expect(screen.getByTestId('user-card-3')).toBeVisible();
  });

  it('renders user cards without opening a personal detail dialog', async () => {
    const fetcher = vi.fn((input: string | URL | Request) =>
      Promise.resolve(
        isFilterDictionaryRequest(input)
          ? filterDictionaryResponse()
          : response([user]),
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    renderPage('/?q=alice');

    const card = await screen.findByTestId('user-card-3');
    expect(within(card).getByText('Canadian 35')).toBeVisible();
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('renders an explicit empty state for a successful empty response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        Promise.resolve(
          isFilterDictionaryRequest(input)
            ? filterDictionaryResponse()
            : response([]),
        ),
      ),
    );

    renderPage();

    expect(await screen.findByText('No users found')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('refreshes sidebar facets after a hobby filter while keeping dictionary options available', async () => {
    const requests: Array<{
      url: string;
      resolve: (response: Response) => void;
    }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        if (isFilterDictionaryRequest(input)) {
          return Promise.resolve(filterDictionaryResponse());
        }
        return new Promise<Response>((resolve) => {
          requests.push({ url: String(input), resolve });
        });
      }),
    );
    vi.stubGlobal('scrollTo', vi.fn());

    renderPage();
    await waitFor(() => expect(requests).toHaveLength(1));
    requests[0]?.resolve(
      response([user], 200, {
        facets: {
          nationalities: [{ value: 'Canadian', count: 7 }],
          hobbies: [
            { value: 'Chess', count: 5 },
            { value: 'Reading', count: 4 },
          ],
        },
      }),
    );

    const hobbyFilter = screen.getByRole('combobox', { name: 'Hobbies' });
    fireEvent.focus(hobbyFilter);
    expect(await screen.findByRole('option', { name: 'Chess' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Sailing' })).toBeVisible();
    fireEvent.click(screen.getByRole('option', { name: 'Chess' }));

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]?.url).toContain('hobby=Chess');
    expect(screen.getByText('Hobby: Chess')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');

    requests[1]?.resolve(
      response([user], 200, {
        query: { hobbies: ['Chess'] },
        facets: {
          nationalities: [{ value: 'Canadian', count: 1 }],
          hobbies: [
            { value: 'Chess', count: 1 },
            { value: 'Sailing', count: 1 },
          ],
        },
      }),
    );
    const sidebar = await screen.findByRole('complementary', {
      name: 'Top filters for current results',
    });
    expect(within(sidebar).getByText('Sailing')).toBeVisible();
    expect(within(sidebar).queryByText('Reading')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Reading' })).toBeVisible();
  });

  it('keeps syntactically valid unknown URL filters recoverable on initial loading and zero results', async () => {
    let resolveRequest!: (value: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        if (isFilterDictionaryRequest(input)) {
          return Promise.resolve(filterDictionaryResponse());
        }
        return new Promise<Response>((resolve) => {
          resolveRequest = resolve;
        });
      }),
    );

    renderPage('/?nationality=Atlantian&hobby=Moonwalking');

    expect(screen.getByText('Nationality: Atlantian')).toBeVisible();
    expect(screen.getByText('Hobby: Moonwalking')).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    resolveRequest(
      response([], 200, {
        query: {
          nationalities: ['Atlantian'],
          hobbies: ['Moonwalking'],
        },
        facets: { nationalities: [], hobbies: [] },
      }),
    );

    expect(await screen.findByText('No users found')).toBeVisible();
    expect(screen.getByText('Nationality: Atlantian')).toBeVisible();
    expect(screen.getByText('Hobby: Moonwalking')).toBeVisible();
  });

  it('keeps an initial error distinct from empty and retries on request', async () => {
    const usersFetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch internal details'))
      .mockResolvedValueOnce(response([user]));
    const fetcher = vi.fn((input: string | URL | Request) =>
      isFilterDictionaryRequest(input)
        ? Promise.resolve(filterDictionaryResponse())
        : usersFetcher(),
    );
    vi.stubGlobal('fetch', fetcher);
    const interaction = userEvent.setup();

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to connect to the user directory.',
    );
    expect(screen.queryByText('No users found')).not.toBeInTheDocument();

    await interaction.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
    expect(usersFetcher).toHaveBeenCalledTimes(2);
  });

  it('cancels and isolates an old request, requests page one and resets scroll on a condition change', async () => {
    const requests: Array<{
      url: string;
      signal?: AbortSignal;
      resolve: (response: Response) => void;
    }> = [];
    const fetcher = vi.fn(
      (input: string | URL | Request, init?: RequestInit) =>
        isFilterDictionaryRequest(input)
          ? Promise.resolve(filterDictionaryResponse())
          : new Promise<Response>((resolve) => {
              requests.push({
                url: String(input),
                signal: init?.signal ?? undefined,
                resolve,
              });
            }),
    );
    vi.stubGlobal('fetch', fetcher);
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);

    renderPage();
    await waitFor(() => expect(requests).toHaveLength(1));

    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'age' },
    });

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0]?.signal?.aborted).toBe(true);
    expect(requests[1]?.url).toContain('sort=age');
    expect(requests[1]?.url).toContain('page=1');
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });

    const freshUser = { ...user, id: 4, firstName: 'Fresh' };
    requests[1]?.resolve(response([freshUser]));
    expect(
      await screen.findByRole('heading', { name: 'Fresh McDonald' }),
    ).toBeVisible();

    requests[0]?.resolve(response([user]));
    expect(
      screen.getByRole('heading', { name: 'Fresh McDonald' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'ALICE McDonald' }),
    ).not.toBeInTheDocument();
  });
});
