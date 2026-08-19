import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';

import { UserDirectoryPage } from './UserDirectoryPage';

describe('UserDirectoryPage accessibility', () => {
  it('has no serious or critical axe violations when loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              String(input) === '/api/dictionary/filter'
                ? {
                    data: {
                      nationalities: ['Canadian'],
                      hobbies: ['Chess', 'Reading'],
                    },
                  }
                : {
                    data: {
                      users: [
                        {
                          id: 1,
                          avatar: 'avatar.png',
                          firstName: 'Anne',
                          lastName: 'O’Neil',
                          age: 31,
                          nationality: 'Canadian',
                          hobbies: ['Chess', 'Reading'],
                        },
                      ],
                      pagination: {
                        page: 1,
                        pageSize: 40,
                        total: 1,
                        totalPages: 1,
                        hasNextPage: false,
                      },
                      query: {
                        q: '',
                        nationalities: [],
                        hobbies: [],
                        sort: 'first_name',
                        direction: 'asc',
                      },
                      facets: {
                        nationalities: [{ value: 'Canadian', count: 1 }],
                        hobbies: [{ value: 'Chess', count: 1 }],
                      },
                    },
                  },
            ),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );
    const { container } = render(<UserDirectoryPage />, { wrapper });
    await screen.findByRole('heading', { name: 'Anne O’Neil' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const results = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const severe = results.violations.filter(
      ({ impact }) => impact === 'serious' || impact === 'critical',
    );
    expect(severe).toEqual([]);
  });
});
