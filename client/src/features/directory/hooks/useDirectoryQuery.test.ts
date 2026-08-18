import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DirectoryQuery, UserDirectoryResponse } from '../api/types';
import {
  directoryQueryKey,
  flattenDirectoryPages,
  useDirectoryQuery,
} from './useDirectoryQuery';

const baseQuery: DirectoryQuery = {
  q: '',
  nationalities: [],
  hobbies: [],
  sort: 'first_name',
  direction: 'asc',
};

function page(pageNumber: number, hasNextPage: boolean): UserDirectoryResponse {
  return {
    users: [
      {
        id: pageNumber,
        avatar: `avatar-${pageNumber}`,
        firstName: `User ${pageNumber}`,
        lastName: 'Example',
        age: 30,
        nationality: 'Canadian',
        hobbies: ['Chess'],
      },
    ],
    pagination: {
      page: pageNumber,
      pageSize: 40,
      total: hasNextPage ? 120 : pageNumber,
      totalPages: hasNextPage ? 3 : pageNumber,
      hasNextPage,
    },
    query: baseQuery,
    facets: { nationalities: [], hobbies: [] },
  };
}

function wrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('directoryQueryKey', () => {
  it('contains all five normalized condition categories but not the page', () => {
    expect(
      directoryQueryKey({
        q: 'Anne Marie',
        nationalities: ['Brazilian', 'Canadian'],
        hobbies: ['Chess', 'Reading'],
        sort: 'age',
        direction: 'desc',
      }),
    ).toEqual([
      'directory',
      'users',
      'Anne Marie',
      ['Brazilian', 'Canadian'],
      ['Chess', 'Reading'],
      'age',
      'desc',
    ]);
  });
});

describe('flattenDirectoryPages', () => {
  it('preserves response order across pages', () => {
    expect(
      flattenDirectoryPages([page(1, true), page(2, false)]).users,
    ).toEqual([
      expect.objectContaining({ id: 1 }),
      expect.objectContaining({ id: 2 }),
    ]);
  });

  it('throws an explicit client contract error for duplicate user IDs', () => {
    const duplicate = page(2, false);
    duplicate.users[0]!.id = 1;

    expect(() =>
      flattenDirectoryPages([page(1, true), duplicate]),
    ).toThrowError(
      expect.objectContaining({
        name: 'ApiError',
        code: 'INVALID_RESPONSE',
        message: 'The server returned duplicate user IDs.',
      }),
    );
  });
});

describe('useDirectoryQuery', () => {
  it('starts at page 1, forwards AbortSignal, and advances only while hasNextPage', async () => {
    const fetcher = vi.fn<typeof fetch>((input) => {
      const requestedPage = Number(
        new URL(String(input), 'http://test').searchParams.get('page'),
      );
      return Promise.resolve(
        new Response(
          JSON.stringify({ data: page(requestedPage, requestedPage === 1) }),
          { status: 200 },
        ),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(() => useDirectoryQuery(baseQuery), {
      wrapper: wrapper(client),
    });

    await waitFor(() => expect(result.current.data?.users).toHaveLength(1));
    expect(String(fetcher.mock.calls[0]![0])).toContain('page=1');
    expect(String(fetcher.mock.calls[0]![0])).toContain('pageSize=40');
    expect(fetcher.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);

    await act(async () => result.current.fetchNextPage());
    await waitFor(() => expect(result.current.data?.users).toHaveLength(2));
    expect(String(fetcher.mock.calls[1]![0])).toContain('page=2');
    expect(result.current.hasNextPage).toBe(false);

    await act(async () => result.current.fetchNextPage());
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('cancels the old request and resets to page 1 when a condition changes', async () => {
    const requests: Array<{
      url: string;
      signal?: AbortSignal;
      resolve: (value: Response) => void;
    }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (input: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((resolve) => {
            requests.push({
              url: String(input),
              signal: init?.signal ?? undefined,
              resolve,
            });
          }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { rerender } = renderHook(
      ({ query }: { query: DirectoryQuery }) => useDirectoryQuery(query),
      { wrapper: wrapper(client), initialProps: { query: baseQuery } },
    );
    await waitFor(() => expect(requests).toHaveLength(1));

    rerender({ query: { ...baseQuery, sort: 'age' } });
    await waitFor(() => expect(requests).toHaveLength(2));

    expect(requests[0]!.signal?.aborted).toBe(true);
    expect(requests[1]!.url).toContain('sort=age');
    expect(requests[1]!.url).toContain('page=1');
  });

  it('keeps loaded pages after a later-page failure and retries only that page', async () => {
    let pageTwoAttempts = 0;
    const fetcher = vi.fn<typeof fetch>((input) => {
      const requestedPage = Number(
        new URL(String(input), 'http://test').searchParams.get('page'),
      );
      if (requestedPage === 2 && ++pageTwoAttempts === 1) {
        return Promise.resolve(new Response('', { status: 500 }));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ data: page(requestedPage, requestedPage === 1) }),
          { status: 200 },
        ),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(
      () => {
        const directory = useDirectoryQuery(baseQuery);
        return {
          data: directory.data,
          error: directory.error,
          isFetchNextPageError: directory.isFetchNextPageError,
          fetchNextPage: directory.fetchNextPage,
        };
      },
      { wrapper: wrapper(client) },
    );

    await waitFor(() => expect(result.current.data?.users).toHaveLength(1));
    await act(async () => result.current.fetchNextPage());
    expect(pageTwoAttempts).toBe(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(client.getQueryState(directoryQueryKey(baseQuery))).toMatchObject({
      status: 'error',
    });
    await waitFor(() =>
      expect(result.current.error).toMatchObject({
        code: 'HTTP_ERROR',
        status: 500,
      }),
    );
    expect(result.current.isFetchNextPageError).toBe(true);
    expect(result.current.data?.users.map(({ id }) => id)).toEqual([1]);

    await act(async () => result.current.fetchNextPage());
    await waitFor(() => expect(result.current.data?.users).toHaveLength(2));
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(
      fetcher.mock.calls.map(([input]) =>
        new URL(String(input), 'http://test').searchParams.get('page'),
      ),
    ).toEqual(['1', '2', '2']);
  });

  it('removes a departed page stack so returning to its key requests only page 1', async () => {
    const fetcher = vi.fn<typeof fetch>((input) => {
      const url = new URL(String(input), 'http://test');
      const pageNumber = Number(url.searchParams.get('page'));
      const isFresh = url.searchParams.get('sort') === 'age';
      const responsePage = page(pageNumber, !isFresh && pageNumber < 3);
      if (isFresh) {
        responsePage.users[0] = {
          ...responsePage.users[0]!,
          id: 99,
          firstName: 'Fresh',
        };
        responsePage.query = { ...baseQuery, sort: 'age' };
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: responsePage }), { status: 200 }),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(['unrelated'], { preserved: true });
    const { result, rerender } = renderHook(
      ({ query }: { query: DirectoryQuery }) => useDirectoryQuery(query),
      { wrapper: wrapper(client), initialProps: { query: baseQuery } },
    );

    await waitFor(() => expect(result.current.data?.users).toHaveLength(1));
    await act(async () => result.current.fetchNextPage());
    await act(async () => result.current.fetchNextPage());
    await waitFor(() =>
      expect(result.current.data?.users.map(({ id }) => id)).toEqual([1, 2, 3]),
    );

    rerender({ query: { ...baseQuery, sort: 'age' } });
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data?.users.map(({ id }) => id)).toEqual([99]),
    );
    expect(String(fetcher.mock.calls.at(-1)![0])).toContain('page=1');

    rerender({ query: baseQuery });
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data?.users.map(({ id }) => id)).toEqual([1]),
    );
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(String(fetcher.mock.calls.at(-1)![0])).not.toContain('sort=age');
    expect(String(fetcher.mock.calls.at(-1)![0])).toContain('page=1');

    expect(client.getQueryData(['unrelated'])).toEqual({ preserved: true });
  });
});
