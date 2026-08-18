import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSeedUsers, type SeedUser } from '../../database/seed-data';
import { migrate } from '../../database/migrate';
import { seed } from '../../database/seed';
import { createTestDatabase, type TestDatabase } from '../../test/database';
import { parseUserQuery } from './user-query.validation';
import {
  findUserFacets,
  findUserPage,
  findUserHobbies,
} from './user.repository';

describe('user repository', () => {
  let testDatabase: TestDatabase;
  const sourceUsers = createSeedUsers();

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
    seed(testDatabase.database);
  });

  afterEach(() => testDatabase.close());

  describe('filtering', () => {
    it('searches the complete q string within either name without splitting or crossing fields', () => {
      expect(ids({ q: 'Anne Marie' })).toEqual([1]);
      expect(ids({ q: 'Anne O' })).toEqual([]);
      expect(ids({ q: 'alice' })).toEqual([2, 3]);
    });

    it('treats SQL wildcard and escape characters as literal search text', () => {
      expect(ids({ q: '%' })).toEqual([4]);
      expect(ids({ q: '_' })).toEqual([4]);
      expect(ids({ q: '\\' })).toEqual([5]);
    });

    it('combines nationalities with OR and hobbies with AND', () => {
      const nationalityActual = ids({
        nationality: ['Canadian', 'Emirati'],
        pageSize: '100',
      });
      const nationalityExpected = sourceUsers
        .filter((user) =>
          ['canadian', 'emirati'].includes(lower(user.nationality)),
        )
        .sort(byFirstNameAsc)
        .map(({ id }) => id);
      expect(nationalityActual).toEqual(nationalityExpected);

      const hobbyActual = ids({
        hobby: ['Reading', 'Chess'],
        pageSize: '100',
      });
      const hobbyExpected = sourceUsers
        .filter((user) => hasAllHobbies(user, ['Reading', 'Chess']))
        .sort(byFirstNameAsc)
        .slice(0, 100)
        .map(({ id }) => id);
      expect(hobbyActual).toEqual(hobbyExpected);
      expect(hobbyActual).toContain(3);
      expect(hobbyActual).not.toContain(2);
    });

    it('combines q, nationality, and hobby dimensions with AND', () => {
      const query = {
        q: 'alice',
        nationality: ['Canadian', 'Brazilian'],
        hobby: 'Chess',
      };

      expect(ids(query)).toEqual([3]);
    });

    it('returns zero rows for valid unknown filter names', () => {
      const result = findUserPage(
        testDatabase.database,
        parseUserQuery({ nationality: 'Atlantian' }),
      );

      expect(result).toEqual({ users: [], total: 0 });
    });
  });

  describe('stable sorting and offset pagination', () => {
    it.each([
      ['first_name', 'asc'],
      ['first_name', 'desc'],
      ['last_name', 'asc'],
      ['last_name', 'desc'],
      ['age', 'asc'],
      ['age', 'desc'],
      ['nationality', 'asc'],
      ['nationality', 'desc'],
    ] as const)(
      'sorts %s %s with the matching id tie direction',
      (sort, direction) => {
        const query = parseUserQuery({ sort, direction, pageSize: '100' });
        const actual = findUserPage(testDatabase.database, query).users;
        const expected = [...sourceUsers]
          .sort(userComparator(sort, direction))
          .slice(0, 100)
          .map(({ id }) => id);

        expect(actual.map(({ id }) => id)).toEqual(expected);
      },
    );

    it('has no duplicate or missing IDs when all pages are merged', () => {
      const merged: number[] = [];
      for (let page = 1; page <= 6; page += 1) {
        merged.push(...ids({ page: String(page), pageSize: '40' }));
      }

      expect(merged).toHaveLength(240);
      expect(new Set(merged).size).toBe(240);
      expect([...merged].sort((a, b) => a - b)).toEqual(
        sourceUsers.map(({ id }) => id),
      );
    });

    it('returns precise pages for empty, partial, exact final, and out-of-range offsets', () => {
      expect(page({ q: 'does-not-exist' })).toEqual({ users: [], total: 0 });
      const partialFinalPage = page({ page: '3', pageSize: '100' });
      expect(partialFinalPage.total).toBe(240);
      expect(partialFinalPage.users).toHaveLength(40);

      const exactFinalPage = page({ page: '6', pageSize: '40' });
      expect(exactFinalPage.total).toBe(240);
      expect(exactFinalPage.users).toHaveLength(40);
      expect(page({ page: '7', pageSize: '40' })).toEqual({
        users: [],
        total: 240,
      });
    });

    it('returns an empty page when a valid page produces an offset beyond safe-number arithmetic', () => {
      const prepare = vi.spyOn(testDatabase.database, 'prepare');

      expect(
        page({ page: String(Number.MAX_SAFE_INTEGER), pageSize: '100' }),
      ).toEqual({ users: [], total: 240 });
      expect(
        prepare.mock.calls.some(([sql]) => String(sql).includes('OFFSET')),
      ).toBe(false);
    });
  });

  describe('facets and hobbies', () => {
    it('computes Top 20 from the fully filtered current result set', () => {
      const query = parseUserQuery({
        nationality: ['Canadian', 'Brazilian'],
        hobby: 'Reading',
      });
      const filtered = filterSource(sourceUsers, query);

      expect(findUserFacets(testDatabase.database, query)).toEqual({
        nationalities: expectedFacet(filtered, (user) => [user.nationality]),
        hobbies: expectedFacet(filtered, (user) => user.hobbies),
      });
    });

    it('sorts facets by count descending then name ascending and limits each to 20', () => {
      const facets = findUserFacets(testDatabase.database, parseUserQuery({}));

      expect(facets.nationalities).toEqual(
        expectedFacet(sourceUsers, (user) => [user.nationality]),
      );
      expect(facets.hobbies).toEqual(
        expectedFacet(sourceUsers, (user) => user.hobbies),
      );
      expect(facets.nationalities).toHaveLength(20);
      expect(facets.hobbies).toHaveLength(20);
    });

    it('returns empty facets when the base result is empty', () => {
      expect(
        findUserFacets(
          testDatabase.database,
          parseUserQuery({ hobby: 'Unknown Hobby' }),
        ),
      ).toEqual({ nationalities: [], hobbies: [] });
    });

    it('loads all current-page hobbies once, sorted by name, in requested user order', () => {
      const hobbies = findUserHobbies(testDatabase.database, [5, 1, 4]);

      expect([...hobbies.keys()]).toEqual([5, 1, 4]);
      expect(hobbies.get(1)).toEqual([]);
      expect(hobbies.get(4)).toEqual(['Chess', 'Hiking', 'Reading']);
      expect(hobbies.get(5)).toEqual(
        [...sourceUsers.find(({ id }) => id === 5)!.hobbies].sort(
          nocaseCompare,
        ),
      );
      expect(findUserHobbies(testDatabase.database, [])).toEqual(new Map());
    });
  });

  function page(raw: Record<string, unknown>) {
    return findUserPage(testDatabase.database, parseUserQuery(raw));
  }

  function ids(raw: Record<string, unknown>): number[] {
    return page(raw).users.map(({ id }) => id);
  }
});

function lower(value: string): string {
  return value.toLocaleLowerCase('en-US');
}

function nocaseCompare(left: string, right: string): number {
  return left.localeCompare(right, 'en-US', { sensitivity: 'base' });
}

function byFirstNameAsc(left: SeedUser, right: SeedUser): number {
  return nocaseCompare(left.firstName, right.firstName) || left.id - right.id;
}

function userComparator(
  field: 'first_name' | 'last_name' | 'age' | 'nationality',
  direction: 'asc' | 'desc',
) {
  return (left: SeedUser, right: SeedUser): number => {
    const comparison = compareUserField(left, right, field);
    const sign = direction === 'asc' ? 1 : -1;
    return comparison * sign || (left.id - right.id) * sign;
  };
}

function compareUserField(
  left: SeedUser,
  right: SeedUser,
  field: 'first_name' | 'last_name' | 'age' | 'nationality',
): number {
  if (field === 'age') return left.age - right.age;
  if (field === 'first_name')
    return nocaseCompare(left.firstName, right.firstName);
  if (field === 'last_name')
    return nocaseCompare(left.lastName, right.lastName);
  return nocaseCompare(left.nationality, right.nationality);
}

function hasAllHobbies(user: SeedUser, hobbies: string[]): boolean {
  const available = new Set(user.hobbies.map(lower));
  return hobbies.every((hobby) => available.has(lower(hobby)));
}

function filterSource(
  users: SeedUser[],
  query: ReturnType<typeof parseUserQuery>,
): SeedUser[] {
  const search = lower(query.q);
  return users.filter(
    (user) =>
      (search === '' ||
        lower(user.firstName).includes(search) ||
        lower(user.lastName).includes(search)) &&
      (query.nationalities.length === 0 ||
        query.nationalities.some(
          (nationality) => lower(nationality) === lower(user.nationality),
        )) &&
      hasAllHobbies(user, query.hobbies),
  );
}

function expectedFacet(
  users: SeedUser[],
  valuesForUser: (user: SeedUser) => string[],
): Array<{ value: string; count: number }> {
  const counts = new Map<string, { name: string; users: Set<number> }>();
  for (const user of users) {
    for (const name of valuesForUser(user)) {
      const key = lower(name);
      const entry = counts.get(key) ?? { name, users: new Set<number>() };
      entry.users.add(user.id);
      counts.set(key, entry);
    }
  }
  return [...counts.values()]
    .map(({ name, users: ids }) => ({ value: name, count: ids.size }))
    .sort(
      (left, right) =>
        right.count - left.count || nocaseCompare(left.value, right.value),
    )
    .slice(0, 20);
}
