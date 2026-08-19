import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDatabase, type TestDatabase } from '../test/database';
import { migrate } from './migrate';
import { resetDatabase } from './reset';
import { seed } from './seed';

interface CountRow {
  value: number;
}

interface DistributionRow {
  hobby_count: number;
  users: number;
}

interface BoundaryRow {
  id: number;
  first_name: string;
  last_name: string;
  age: number;
  nationality: string;
  hobby_count: number;
}

describe('deterministic seed data', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
  });

  afterEach(() => {
    testDatabase.close();
  });

  it('seeds enough deterministic data for pagination and Top 20 truncation', () => {
    expect(seed(testDatabase.database)).toBe(true);

    expect(tableCount('users')).toBe(240);
    expect(tableCount('nationalities')).toBeGreaterThan(20);
    expect(tableCount('hobbies')).toBeGreaterThan(20);
    expect(
      distinctUserDimensionCount('nationality_id', 'users'),
    ).toBeGreaterThan(20);
    expect(
      distinctUserDimensionCount('hobby_id', 'user_hobbies'),
    ).toBeGreaterThan(20);
  });

  it('assigns every user one of the five local avatar assets', () => {
    seed(testDatabase.database);

    const rows = testDatabase.database
      .prepare('SELECT DISTINCT avatar_url AS value FROM users ORDER BY value')
      .all() as { value: string }[];

    expect(rows.map(({ value }) => value)).toEqual([
      '/avatars/avatar-1.jpg',
      '/avatars/avatar-2.jpg',
      '/avatars/avatar-3.jpg',
      '/avatars/avatar-4.jpg',
      '/avatars/avatar-5.jpg',
    ]);
  });

  it('covers every hobby count from zero through ten', () => {
    seed(testDatabase.database);

    const distribution = testDatabase.database
      .prepare(
        `SELECT hobby_count, COUNT(*) AS users
         FROM (
           SELECT u.id, COUNT(uh.hobby_id) AS hobby_count
           FROM users u
           LEFT JOIN user_hobbies uh ON uh.user_id = u.id
           GROUP BY u.id
         )
         GROUP BY hobby_count
         ORDER BY hobby_count`,
      )
      .all() as DistributionRow[];
    const hobbyCounts = [
      ...new Set(distribution.map(({ hobby_count }) => hobby_count)),
    ];

    expect(hobbyCounts).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(distribution.every(({ users }) => users > 0)).toBe(true);
  });

  it('includes stable boundary samples for later query tests', () => {
    seed(testDatabase.database);

    const rows = testDatabase.database
      .prepare(
        `SELECT u.id, u.first_name, u.last_name, u.age, n.name AS nationality,
                COUNT(uh.hobby_id) AS hobby_count
         FROM users u
         JOIN nationalities n ON n.id = u.nationality_id
         LEFT JOIN user_hobbies uh ON uh.user_id = u.id
         WHERE u.id BETWEEN 1 AND 7
         GROUP BY u.id
         ORDER BY u.id`,
      )
      .all() as BoundaryRow[];

    expect(rows).toEqual([
      {
        id: 1,
        first_name: 'Anne Marie',
        last_name: "O'Neil",
        age: 16,
        nationality: 'Emirati',
        hobby_count: 0,
      },
      {
        id: 2,
        first_name: 'alice',
        last_name: 'McDonald',
        age: 80,
        nationality: 'Canadian',
        hobby_count: 1,
      },
      {
        id: 3,
        first_name: 'ALICE',
        last_name: 'MacDonald',
        age: 35,
        nationality: 'Canadian',
        hobby_count: 2,
      },
      {
        id: 4,
        first_name: 'Percent%',
        last_name: 'Under_score',
        age: 35,
        nationality: 'Canadian',
        hobby_count: 3,
      },
      {
        id: 5,
        first_name: 'Back\\Slash',
        last_name: 'Tie',
        age: 42,
        nationality: 'Brazilian',
        hobby_count: 10,
      },
      {
        id: 6,
        first_name: 'Same',
        last_name: 'Tie',
        age: 42,
        nationality: 'Brazilian',
        hobby_count: 4,
      },
      {
        id: 7,
        first_name: 'Same',
        last_name: 'Taylor',
        age: 42,
        nationality: 'Brazilian',
        hobby_count: 4,
      },
    ]);
  });

  it('does not duplicate data when seed runs twice', () => {
    seed(testDatabase.database);
    const firstCounts = allCounts();

    expect(seed(testDatabase.database)).toBe(false);
    expect(allCounts()).toEqual(firstCounts);
  });

  it('does not add to or overwrite a database that already has a user', () => {
    testDatabase.database
      .prepare("INSERT INTO nationalities (id, name) VALUES (99, 'Custom')")
      .run();
    testDatabase.database
      .prepare(
        `INSERT INTO users
          (id, avatar_url, first_name, last_name, age, nationality_id)
         VALUES (999, 'custom-avatar', 'Existing', 'Person', 55, 99)`,
      )
      .run();

    expect(seed(testDatabase.database)).toBe(false);
    expect(allCounts()).toEqual({
      hobbies: 0,
      nationalities: 1,
      user_hobbies: 0,
      users: 1,
    });
    expect(
      testDatabase.database.prepare('SELECT * FROM users WHERE id = 999').get(),
    ).toMatchObject({
      avatar_url: 'custom-avatar',
      first_name: 'Existing',
      last_name: 'Person',
      age: 55,
      nationality_id: 99,
    });
  });

  it('rebuilds deterministic data only through the explicit reset function', () => {
    seed(testDatabase.database);
    testDatabase.database.prepare('DELETE FROM users WHERE id = 1').run();

    resetDatabase(testDatabase.database);
    const firstSnapshot = boundarySnapshot();
    resetDatabase(testDatabase.database);

    expect(tableCount('users')).toBe(240);
    expect(boundarySnapshot()).toEqual(firstSnapshot);
    expect(firstSnapshot).toContain('1|Anne Marie|16');
  });

  it('does not route ordinary lifecycle scripts through db:reset', () => {
    const packageJson = JSON.parse(
      readFileSync(join(__dirname, '../../package.json'), 'utf8'),
    ) as { scripts: Record<string, string> };

    expect(packageJson.scripts['db:reset']).toBeDefined();
    for (const script of ['dev', 'start', 'db:migrate', 'db:seed']) {
      expect(packageJson.scripts[script]).toBeDefined();
      expect(packageJson.scripts[script]).not.toMatch(/reset/i);
    }
  });

  it('packages every versioned migration for the compiled database CLI', () => {
    const packageJson = JSON.parse(
      readFileSync(join(__dirname, '../../package.json'), 'utf8'),
    ) as { scripts: Record<string, string> };

    expect(packageJson.scripts.build).toContain('copy-migrations.js');
    expect(packageJson.scripts.build).not.toContain('001_initial.sql');
  });

  function tableCount(table: string): number {
    return (
      testDatabase.database
        .prepare(`SELECT COUNT(*) AS value FROM ${table}`)
        .get() as CountRow
    ).value;
  }

  function allCounts(): Record<string, number> {
    return {
      hobbies: tableCount('hobbies'),
      nationalities: tableCount('nationalities'),
      user_hobbies: tableCount('user_hobbies'),
      users: tableCount('users'),
    };
  }

  function distinctUserDimensionCount(column: string, table: string): number {
    return (
      testDatabase.database
        .prepare(`SELECT COUNT(DISTINCT ${column}) AS value FROM ${table}`)
        .get() as CountRow
    ).value;
  }

  function boundarySnapshot(): string[] {
    return (
      testDatabase.database
        .prepare(
          `SELECT id || '|' || first_name || '|' || age AS name
           FROM users WHERE id <= 7 ORDER BY id`,
        )
        .all() as Array<{ name: string }>
    ).map(({ name }) => name);
  }
});
