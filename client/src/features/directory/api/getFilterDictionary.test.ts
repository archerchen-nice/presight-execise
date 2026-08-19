import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../../shared/api-error';
import { getFilterDictionary } from './getFilterDictionary';

describe('getFilterDictionary', () => {
  it('loads the complete filter dictionary from the API', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            nationalities: ['Brazilian', 'Canadian'],
            hobbies: ['Chess', 'Reading'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const signal = new AbortController().signal;

    await expect(getFilterDictionary(signal, fetcher)).resolves.toEqual({
      nationalities: ['Brazilian', 'Canadian'],
      hobbies: ['Chess', 'Reading'],
    });
    expect(fetcher).toHaveBeenCalledWith('/api/dictionary/filter', {
      headers: { Accept: 'application/json' },
      signal,
    });
  });

  it('rejects malformed successful responses', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { nationalities: ['Canadian'] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(getFilterDictionary(undefined, fetcher)).rejects.toEqual(
      new ApiError(
        'The server returned an invalid response.',
        200,
        'INVALID_RESPONSE',
      ),
    );
  });
});
