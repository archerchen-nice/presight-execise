import { describe, expect, it } from 'vitest';

import {
  DEFAULT_DIRECTORY_QUERY,
  parseDirectoryQuery,
  serializeDirectoryQuery,
} from './directoryQueryState';

describe('directory query state', () => {
  it('uses defaults for an empty query string', () => {
    const parsed = parseDirectoryQuery(new URLSearchParams());

    expect(parsed.query).toEqual(DEFAULT_DIRECTORY_QUERY);
    expect(parsed.canonicalSearch).toBe('');
  });

  it('normalizes search text and repeated filters', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(
        'q=%20Anne%20Marie%20&nationality=Canadian&nationality=canadian&hobby=Reading&hobby=Chess',
      ),
    );

    expect(parsed.query.q).toBe('Anne Marie');
    expect(parsed.query.nationalities).toEqual(['Canadian']);
    expect(parsed.query.hobbies).toEqual(['Chess', 'Reading']);
  });

  it('falls back from invalid sorting while retaining valid values', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams('q=alice&sort=unknown&direction=desc'),
    );

    expect(parsed.query).toMatchObject({
      q: 'alice',
      sort: 'first_name',
      direction: 'desc',
    });
  });

  it('round-trips all URL-backed directory fields', () => {
    const query = {
      q: 'Anne Marie',
      nationalities: ['Brazilian', 'Canadian'],
      hobbies: ['Chess', 'Reading'],
      sort: 'last_name' as const,
      direction: 'desc' as const,
    };

    const serialized = serializeDirectoryQuery(query);
    const parsed = parseDirectoryQuery(new URLSearchParams(serialized));

    expect(parsed.query).toEqual(query);
    expect(parsed.canonicalSearch).toBe(serialized);
  });
});
