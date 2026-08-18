import { describe, expect, it } from 'vitest';

import {
  DEFAULT_DIRECTORY_QUERY,
  parseDirectoryQuery,
  serializeDirectoryQuery,
} from './directoryQueryState';

describe('directory query state', () => {
  it('uses defaults and serializes them to an empty canonical query string', () => {
    const parsed = parseDirectoryQuery(new URLSearchParams());

    expect(parsed.query).toEqual(DEFAULT_DIRECTORY_QUERY);
    expect(parsed.canonicalSearch).toBe('');
    expect(parsed.isCanonical).toBe(true);
  });

  it('takes the first valid repeated q and preserves a complete multi-word value', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(`q=${'x'.repeat(101)}&q=%20Anne%20Marie%20&q=later`),
    );

    expect(parsed.query.q).toBe('Anne Marie');
    expect(parsed.canonicalSearch).toBe('q=Anne+Marie');
    expect(parsed.isCanonical).toBe(false);
  });

  it('normalizes, case-insensitively deduplicates and stably sorts repeated filters', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(
        'nationality=Zulu&nationality=%20canadian%20&nationality=CANADIAN&hobby=reading&hobby=Chess&hobby=READING',
      ),
    );

    expect(parsed.query.nationalities).toEqual(['canadian', 'Zulu']);
    expect(parsed.query.hobbies).toEqual(['Chess', 'reading']);
    expect(parsed.canonicalSearch).toBe(
      'nationality=canadian&nationality=Zulu&hobby=Chess&hobby=reading',
    );
  });

  it('drops empty and overlong filters then keeps the first 50 in canonical sort order', () => {
    const input = new URLSearchParams();
    input.append('nationality', '');
    input.append('nationality', 'x'.repeat(81));
    for (let index = 54; index >= 0; index -= 1) {
      input.append('nationality', `Country ${String(index).padStart(2, '0')}`);
    }

    const parsed = parseDirectoryQuery(input);

    expect(parsed.query.nationalities).toHaveLength(50);
    expect(parsed.query.nationalities[0]).toBe('Country 00');
    expect(parsed.query.nationalities.at(-1)).toBe('Country 49');
  });

  it('repairs invalid sort and direction independently while retaining valid values', () => {
    expect(
      parseDirectoryQuery(
        new URLSearchParams('q=alice&sort=unknown&direction=desc'),
      ),
    ).toMatchObject({
      query: { q: 'alice', sort: 'first_name', direction: 'desc' },
      canonicalSearch: 'q=alice&direction=desc',
      isCanonical: false,
    });

    expect(
      parseDirectoryQuery(
        new URLSearchParams('q=alice&sort=age&direction=sideways'),
      ).query,
    ).toMatchObject({ q: 'alice', sort: 'age', direction: 'asc' });
  });

  it('preserves syntactically valid unknown filter values', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams('nationality=Atlantian&hobby=Moonwalking'),
    );

    expect(parsed.query.nationalities).toEqual(['Atlantian']);
    expect(parsed.query.hobbies).toEqual(['Moonwalking']);
  });

  it('removes pagination, detail, scroll and other non-contract parameters', () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(
        'q=alice&page=2&pageSize=10&detail=3&scroll=900&utm_source=test',
      ),
    );

    expect(parsed.canonicalSearch).toBe('q=alice');
    expect(parsed.isCanonical).toBe(false);
  });

  it('round-trips every canonical field without changing serialization', () => {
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
    expect(parsed.isCanonical).toBe(true);
  });
});
