import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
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

function payload(users: (typeof user)[]) {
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
      },
      facets: { nationalities: [], hobbies: [] },
    },
  };
}

function response(users: (typeof user)[], status = 200): Response {
  return new Response(
    JSON.stringify(
      status === 200
        ? payload(users)
        : { error: { code: 'INTERNAL_ERROR', message: 'Please try again.' } },
    ),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<UserDirectoryPage />, { wrapper });
}

afterEach(() => vi.unstubAllGlobals());

describe('UserDirectoryPage', () => {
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

  it('renders an explicit empty state for a successful empty response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([])));

    renderPage();

    expect(await screen.findByText('No users found')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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
});
