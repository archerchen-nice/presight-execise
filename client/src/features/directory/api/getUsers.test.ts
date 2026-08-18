import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../../shared/api-error';
import { getUsers } from './getUsers';
import type { DirectoryQuery } from './types';

const defaultQuery: DirectoryQuery = {
  q: '',
  nationalities: [],
  hobbies: [],
  sort: 'first_name',
  direction: 'asc',
};

const validPayload = {
  data: {
    users: [
      {
        id: 3,
        avatar: 'https://example.com/avatars/3.png',
        firstName: 'ALICE',
        lastName: 'McDonald',
        age: 35,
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
};

describe('getUsers', () => {
  it('requests the relative users endpoint and parses a valid response', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(validPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).resolves.toEqual(validPayload.data);
    expect(fetcher).toHaveBeenCalledWith(
      '/api/users?sort=first_name&direction=asc&page=1&pageSize=40',
      {
        headers: { Accept: 'application/json' },
        signal: undefined,
      },
    );
  });

  it('stably serializes complete query conditions and repeated filters', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify(validPayload), { status: 200 }),
      );
    const signal = new AbortController().signal;

    await getUsers(
      {
        q: 'Anne Marie',
        nationalities: ['Brazilian', 'Canadian'],
        hobbies: ['Chess', 'Reading'],
        sort: 'age',
        direction: 'desc',
      },
      3,
      signal,
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledWith(
      '/api/users?q=Anne+Marie&nationality=Brazilian&nationality=Canadian&hobby=Chess&hobby=Reading&sort=age&direction=desc&page=3&pageSize=40',
      { headers: { Accept: 'application/json' }, signal },
    );
  });

  it('maps an HTTP error response to the shared ApiError', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'SQLITE SELECT token from /private/app.sqlite',
            requestId: 'safe-request_123',
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toEqual(
      new ApiError(
        'An unexpected error occurred.',
        500,
        'INTERNAL_ERROR',
        'safe-request_123',
      ),
    );
  });

  it.each([
    ['an empty body', ''],
    ['a non-JSON body', '<html>upstream failed</html>'],
  ])('classifies 5xx with %s as a safe HTTP error', async (_case, body) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(body, { status: 503 }));

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toEqual(
      new ApiError('Unable to load the user directory.', 503, 'HTTP_ERROR'),
    );
  });

  it('maps a network failure to a safe shared ApiError', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch internal details'));

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toEqual(
      new ApiError(
        'Unable to connect to the user directory.',
        undefined,
        'NETWORK_ERROR',
      ),
    );
  });

  it('preserves AbortError so query cancellation stays isolated', async () => {
    const abortError = new DOMException(
      'The operation was aborted.',
      'AbortError',
    );
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(abortError);

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toBe(abortError);
  });

  it.each([
    ['invalid JSON', new Response('{', { status: 200 })],
    [
      'invalid DTO',
      new Response(
        JSON.stringify({
          data: {
            ...validPayload.data,
            users: [{ ...validPayload.data.users[0], age: '35' }],
          },
        }),
        { status: 200 },
      ),
    ],
  ])('fails clearly for %s', async (_case, response) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
      message: 'The server returned an invalid response.',
    });
  });

  it.each([
    [
      'an unsupported direction',
      { query: { ...validPayload.data.query, direction: 'sideways' } },
    ],
    [
      'a negative pagination total',
      { pagination: { ...validPayload.data.pagination, total: -1 } },
    ],
    [
      'a fractional page',
      { pagination: { ...validPayload.data.pagination, page: 1.5 } },
    ],
  ])('rejects a DTO with %s', async (_case, replacement) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ data: { ...validPayload.data, ...replacement } }),
          { status: 200 },
        ),
      );

    await expect(
      getUsers(defaultQuery, undefined, undefined, fetcher),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });
});
