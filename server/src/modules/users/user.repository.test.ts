import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { migrate } from '../../database/migrate';
import { seed } from '../../database/seed';
import { createTestDatabase, type TestDatabase } from '../../test/database';
import { parseUserQuery } from './user-query.validation';
import {
  findUserFacets,
  findUserHobbies,
  findUserPage,
} from './user.repository';

describe('user repository', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
    seed(testDatabase.database);
  });

  afterEach(() => testDatabase.close());

  it('searches first and last names using the complete search value', () => {
    expect(ids({ q: 'Anne Marie' })).toEqual([1]);
    expect(ids({ q: 'alice' })).toEqual([2, 3]);
    expect(ids({ q: 'Anne O' })).toEqual([]);
  });

  it('combines nationalities with OR, hobbies with AND, and filter groups with AND', () => {
    const query = parseUserQuery({
      nationality: ['Canadian', 'Brazilian'],
      hobby: ['Reading', 'Chess'],
      pageSize: '100',
    });
    const users = findUserPage(testDatabase.database, query).users;
    const hobbies = findUserHobbies(
      testDatabase.database,
      users.map(({ id }) => id),
    );

    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(['Canadian', 'Brazilian']).toContain(user.nationality);
      expect(hobbies.get(user.id)).toEqual(
        expect.arrayContaining(['Reading', 'Chess']),
      );
    }

    expect(
      ids({ q: 'alice', nationality: 'Canadian', hobby: 'Chess' }),
    ).toEqual([3]);
  });

  it('sorts deterministically and paginates without overlapping users', () => {
    const first = findUserPage(
      testDatabase.database,
      parseUserQuery({
        sort: 'age',
        direction: 'desc',
        page: '1',
        pageSize: '40',
      }),
    );
    const second = findUserPage(
      testDatabase.database,
      parseUserQuery({
        sort: 'age',
        direction: 'desc',
        page: '2',
        pageSize: '40',
      }),
    );

    expect(first.total).toBe(240);
    expect(first.users).toHaveLength(40);
    expect(second.users).toHaveLength(40);
    expect(new Set(first.users.map(({ id }) => id))).not.toEqual(
      new Set(second.users.map(({ id }) => id)),
    );
    expect(
      first.users.some(({ id }) => second.users.some((user) => user.id === id)),
    ).toBe(false);

    for (let index = 1; index < first.users.length; index += 1) {
      const previous = first.users[index - 1]!;
      const current = first.users[index]!;
      expect(previous.age).toBeGreaterThanOrEqual(current.age);
      if (previous.age === current.age) {
        expect(previous.id).toBeGreaterThan(current.id);
      }
    }
  });

  it('returns Top 20 facets for the active result set', () => {
    const facets = findUserFacets(
      testDatabase.database,
      parseUserQuery({ q: 'alice' }),
    );

    expect(facets).toEqual({
      nationalities: [{ value: 'Canadian', count: 2 }],
      hobbies: [
        { value: 'Reading', count: 2 },
        { value: 'Chess', count: 1 },
      ],
    });

    const allFacets = findUserFacets(testDatabase.database, parseUserQuery({}));
    expect(allFacets.nationalities).toHaveLength(20);
    expect(allFacets.hobbies).toHaveLength(20);
  });

  function ids(raw: Record<string, unknown>): number[] {
    return findUserPage(testDatabase.database, parseUserQuery(raw)).users.map(
      ({ id }) => id,
    );
  }
});
