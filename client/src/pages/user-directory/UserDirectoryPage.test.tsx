import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  it('renders labeled search and sort controls with the URL state', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([user])));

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
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(request));

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');

    resolveRequest(response([user]));

    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
    expect(screen.getByTestId('user-card-3')).toBeVisible();
  });

  it('opens loaded details without a request or URL change and restores card focus', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([user]));
    vi.stubGlobal('fetch', fetcher);
    const interaction = userEvent.setup();
    window.history.replaceState(null, '', '/?q=alice');
    renderPage('/?q=alice');

    const card = await screen.findByRole('button', {
      name: /view details for alice mcdonald/i,
    });
    const before = window.location.href;
    await interaction.click(card);

    expect(
      screen.getByRole('dialog', { name: 'ALICE McDonald' }),
    ).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(before);

    await interaction.click(
      screen.getByRole('button', { name: 'Close details' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(card).toHaveFocus();
  });

  it('renders an explicit empty state for a successful empty response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([])));

    renderPage();

    expect(await screen.findByText('No users found')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders response facets and immediately requests a toggled filter without retaining old candidates', async () => {
    const requests: Array<{
      url: string;
      resolve: (response: Response) => void;
    }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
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
          hobbies: [{ value: 'Chess', count: 5 }],
        },
      }),
    );

    const canadian = await screen.findByRole('checkbox', {
      name: 'Canadian (7)',
    });
    expect(screen.getByRole('checkbox', { name: 'Chess (5)' })).toBeVisible();
    fireEvent.click(canadian);

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]?.url).toContain('nationality=Canadian');
    expect(screen.getByText('Nationality: Canadian')).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');

    requests[1]?.resolve(
      response([], 200, {
        query: { nationalities: ['Canadian'] },
        facets: { nationalities: [], hobbies: [] },
      }),
    );
    expect(await screen.findByText('No users found')).toBeVisible();
    expect(screen.getByText('Nationality: Canadian')).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('keeps syntactically valid unknown URL filters recoverable on initial loading and zero results', async () => {
    let resolveRequest!: (value: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveRequest = resolve;
          }),
      ),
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
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch internal details'))
      .mockResolvedValueOnce(response([user]));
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
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('cancels and isolates an old request, requests page one and resets scroll on a condition change', async () => {
    const requests: Array<{
      url: string;
      signal?: AbortSignal;
      resolve: (response: Response) => void;
    }> = [];
    const fetcher = vi.fn(
      (input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((resolve) => {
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
