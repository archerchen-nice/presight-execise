import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestDatabase, type TestDatabase } from '../test/database';
import { initializeDatabase } from './initialize';

describe('initializeDatabase', () => {
  let testDatabase: TestDatabase | undefined;

  afterEach(() => testDatabase?.close());

  it('migrates before invoking the existing empty-only seed operation', () => {
    const calls: string[] = [];
    const database = {} as never;
    const migrate = vi.fn(() => calls.push('migrate'));
    const seed = vi.fn(() => {
      calls.push('seed');
      return false;
    });

    expect(initializeDatabase(database, { migrate, seed })).toBe(false);
    expect(calls).toEqual(['migrate', 'seed']);
    expect(migrate).toHaveBeenCalledWith(database);
    expect(seed).toHaveBeenCalledWith(database);
  });

  it('migrates and seeds a new database', () => {
    testDatabase = createTestDatabase();

    expect(initializeDatabase(testDatabase.database)).toBe(true);
    expect(userCount(testDatabase)).toBe(240);
  });

  it('does not reset or top up a database that already contains users', () => {
    testDatabase = createTestDatabase();
    initializeDatabase(testDatabase.database);
    testDatabase.database.prepare('DELETE FROM users WHERE id = 1').run();

    expect(initializeDatabase(testDatabase.database)).toBe(false);
    expect(userCount(testDatabase)).toBe(239);
  });
});

function userCount(testDatabase: TestDatabase): number {
  return (
    testDatabase.database
      .prepare('SELECT COUNT(*) AS count FROM users')
      .get() as { count: number }
  ).count;
}
