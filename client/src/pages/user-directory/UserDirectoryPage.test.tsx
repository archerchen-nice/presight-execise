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
  avatar: '/avatars/avatar-1.jpg',
  firstName: 'ALICE',
  lastName: 'McDonald',
  age: 35,
  nationality: 'Canadian',
  hobbies: ['Chess', 'Reading'],
};

function response(
  users: (typeof user)[],
  options: {
    facets?: {
      nationalities: { value: string; count: number }[];
      hobbies: { value: string; count: number }[];
    };
    hobbies?: string[];
  } = {},
): Response {
  return Response.json({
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
        hobbies: options.hobbies ?? [],
        sort: 'first_name',
        direction: 'asc',
      },
      facets: options.facets ?? { nationalities: [], hobbies: [] },
    },
  });
}

function dictionaryResponse(): Response {
  return Response.json({
    data: {
      nationalities: ['Brazilian', 'Canadian'],
      hobbies: ['Chess', 'Reading', 'Sailing'],
    },
  });
}

function isDictionaryRequest(input: string | URL | Request): boolean {
  return String(input) === '/api/dictionary/filter';
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<UserDirectoryPage />, { wrapper });
}

afterEach(() => vi.unstubAllGlobals());

describe('UserDirectoryPage', () => {
  it('shows loading feedback before rendering users', async () => {
    let resolveUsers!: (value: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        isDictionaryRequest(input)
          ? Promise.resolve(dictionaryResponse())
          : new Promise<Response>((resolve) => {
              resolveUsers = resolve;
            }),
      ),
    );

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading users');

    resolveUsers(response([user]));
    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
  });

  it('shows an empty state for an empty result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        Promise.resolve(
          isDictionaryRequest(input) ? dictionaryResponse() : response([]),
        ),
      ),
    );

    renderPage();
    expect(await screen.findByText('No users found')).toBeVisible();
  });

  it('shows an error and retries the users request', async () => {
    const usersFetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(response([user]));
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        isDictionaryRequest(input)
          ? Promise.resolve(dictionaryResponse())
          : usersFetcher(),
      ),
    );
    const interaction = userEvent.setup();

    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to connect to the user directory.',
    );

    await interaction.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByRole('heading', { name: 'ALICE McDonald' }),
    ).toBeVisible();
  });

  it('refreshes the user list and sidebar after selecting a hobby', async () => {
    const requests: Array<{
      url: string;
      resolve: (value: Response) => void;
    }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        if (isDictionaryRequest(input)) {
          return Promise.resolve(dictionaryResponse());
        }
        return new Promise<Response>((resolve) => {
          requests.push({ url: String(input), resolve });
        });
      }),
    );

    renderPage();
    await waitFor(() => expect(requests).toHaveLength(1));
    requests[0]!.resolve(
      response([user], {
        facets: {
          nationalities: [{ value: 'Canadian', count: 7 }],
          hobbies: [
            { value: 'Chess', count: 5 },
            { value: 'Reading', count: 4 },
          ],
        },
      }),
    );

    const hobbyFilter = await screen.findByRole('combobox', {
      name: 'Hobbies',
    });
    fireEvent.focus(hobbyFilter);
    fireEvent.click(await screen.findByRole('option', { name: 'Chess' }));

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]!.url).toContain('hobby=Chess');
    requests[1]!.resolve(
      response([user], {
        hobbies: ['Chess'],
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
  });
});
