import { describe, expect, it } from 'vitest';

import { parseUserQuery } from './user-query.validation';

describe('parseUserQuery', () => {
  it('applies documented defaults and trims the search text', () => {
    expect(parseUserQuery({ q: '  Anne Marie  ' })).toEqual({
      q: 'Anne Marie',
      nationalities: [],
      hobbies: [],
      sort: 'first_name',
      direction: 'asc',
      page: 1,
      pageSize: 40,
    });
  });

  it('normalizes repeated filters by trimming, case-insensitive deduplication, and stable name sorting', () => {
    expect(
      parseUserQuery({
        nationality: ['  Zimbabwean ', 'canadian', 'Canadian'],
        hobby: ['Yoga', ' reading ', 'YOGA'],
      }),
    ).toMatchObject({
      nationalities: ['canadian', 'Zimbabwean'],
      hobbies: ['reading', 'Yoga'],
    });
  });

  it.each([
    [{ nationality: '' }, 'nationality'],
    [{ nationality: ['Canadian', ' '] }, 'nationality'],
    [{ hobby: '' }, 'hobby'],
    [{ hobby: ['Reading', '  '] }, 'hobby'],
  ])('rejects empty repeated values: %j', (query, field) => {
    expect(() => parseUserQuery(query)).toThrowError(
      expect.objectContaining({ fields: expect.arrayContaining([field]) }),
    );
  });

  it('rejects overlong search and filter values', () => {
    expect(() => parseUserQuery({ q: 'x'.repeat(101) })).toThrow();
    expect(() => parseUserQuery({ nationality: 'x'.repeat(81) })).toThrow();
    expect(() => parseUserQuery({ hobby: 'x'.repeat(81) })).toThrow();
  });

  it('rejects more than 50 unique values after deduplication', () => {
    const values = Array.from({ length: 51 }, (_, index) => `value-${index}`);

    expect(() => parseUserQuery({ nationality: values })).toThrow();
    expect(() => parseUserQuery({ hobby: values })).toThrow();
    expect(() =>
      parseUserQuery({ hobby: [...values.slice(0, 50), 'VALUE-0'] }),
    ).not.toThrow();
  });

  it.each([
    { sort: 'id' },
    { direction: 'sideways' },
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { pageSize: '0' },
    { pageSize: '101' },
    { pageSize: '2.5' },
    { q: ['a', 'b'] },
  ])('rejects invalid scalar or pagination input: %j', (query) => {
    expect(() => parseUserQuery(query)).toThrow();
  });

  it('accepts every whitelisted sort and direction', () => {
    for (const sort of ['first_name', 'last_name', 'age', 'nationality']) {
      for (const direction of ['asc', 'desc']) {
        expect(parseUserQuery({ sort, direction })).toMatchObject({
          sort,
          direction,
        });
      }
    }
  });

  it('accepts every positive safe-integer page without imposing a design-level cap', () => {
    expect(parseUserQuery({ page: String(Number.MAX_SAFE_INTEGER) }).page).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });
});
