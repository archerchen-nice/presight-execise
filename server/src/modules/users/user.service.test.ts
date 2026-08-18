import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { migrate } from '../../database/migrate';
import { seed } from '../../database/seed';
import { createTestDatabase, type TestDatabase } from '../../test/database';
import { parseUserQuery } from './user-query.validation';
import { getUserDirectory, type UserRepository } from './user.service';

describe('getUserDirectory', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
    seed(testDatabase.database);
  });

  afterEach(() => testDatabase.close());

  it('builds the normalized DTO with complete sorted hobbies and no pagination fields in query', () => {
    const query = parseUserQuery({
      q: '  Same ',
      nationality: ['brazilian', 'Brazilian'],
      hobby: ['Photography', ' reading ', 'READING'],
      sort: 'age',
      direction: 'desc',
      page: '1',
      pageSize: '1',
    });

    const result = getUserDirectory(testDatabase.database, query);

    expect(result.query).toEqual({
      q: 'Same',
      nationalities: ['brazilian'],
      hobbies: ['Photography', 'reading'],
      sort: 'age',
      direction: 'desc',
    });
    expect(result.query).not.toHaveProperty('page');
    expect(result.query).not.toHaveProperty('pageSize');
    expect(result.users).toEqual([
      {
        id: 7,
        avatar: 'https://example.com/avatars/7.png',
        firstName: 'Same',
        lastName: 'Tie',
        age: 42,
        nationality: 'Brazilian',
        hobbies: ['Chess', 'Hiking', 'Photography', 'Reading'],
      },
    ]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
    });
  });

  it.each([
    [{ q: 'missing' }, { total: 0, totalPages: 0, hasNextPage: false }],
    [
      { page: '3', pageSize: '100' },
      { total: 240, totalPages: 3, hasNextPage: false },
    ],
    [
      { page: '6', pageSize: '40' },
      { total: 240, totalPages: 6, hasNextPage: false },
    ],
    [
      { page: '7', pageSize: '40' },
      { total: 240, totalPages: 6, hasNextPage: false },
    ],
  ])('calculates exact pagination metadata for %j', (raw, expected) => {
    const result = getUserDirectory(testDatabase.database, parseUserQuery(raw));

    expect(result.pagination).toMatchObject(expected);
  });

  it('runs page, hobbies, and facets in one read-only SQLite transaction', () => {
    const assertReadOnlyTransaction = vi.fn(() => {
      expect(testDatabase.database.inTransaction).toBe(true);
      expect(() =>
        testDatabase.database
          .prepare("INSERT INTO hobbies (name) VALUES ('Should Fail')")
          .run(),
      ).toThrow(/readonly/i);
    });
    const repository: UserRepository = {
      findPage: vi.fn(() => {
        assertReadOnlyTransaction();
        return { users: [], total: 0 };
      }),
      findHobbies: vi.fn(() => {
        assertReadOnlyTransaction();
        return new Map();
      }),
      findFacets: vi.fn(() => {
        assertReadOnlyTransaction();
        return { nationalities: [], hobbies: [] };
      }),
    };

    getUserDirectory(testDatabase.database, parseUserQuery({}), repository);

    expect(assertReadOnlyTransaction).toHaveBeenCalledTimes(3);
    expect(testDatabase.database.inTransaction).toBe(false);
    expect(queryOnly(testDatabase.database)).toBe(0);
  });

  it('restores an existing query-only connection state after the transaction', () => {
    testDatabase.database.pragma('query_only = ON');

    getUserDirectory(testDatabase.database, parseUserQuery({ pageSize: '1' }));

    expect(queryOnly(testDatabase.database)).toBe(1);
  });

  it('keeps total and facets for a safe-integer page whose offset cannot be queried safely', () => {
    const result = getUserDirectory(
      testDatabase.database,
      parseUserQuery({
        page: String(Number.MAX_SAFE_INTEGER),
        pageSize: '100',
      }),
    );

    expect(result.users).toEqual([]);
    expect(result.pagination).toEqual({
      page: Number.MAX_SAFE_INTEGER,
      pageSize: 100,
      total: 240,
      totalPages: 3,
      hasNextPage: false,
    });
    expect(result.facets.nationalities).toHaveLength(20);
    expect(result.facets.hobbies).toHaveLength(20);
  });
});

function queryOnly(database: Database.Database): number {
  return (database.prepare('PRAGMA query_only').get() as { query_only: number })
    .query_only;
}
