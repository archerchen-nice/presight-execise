import type Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDatabase, type TestDatabase } from '../test/database';
import { migrate } from './migrate';

interface NameRow {
  name: string;
}

interface NumberRow {
  value: number;
}

interface IndexColumnRow {
  name: string | null;
  coll: string;
}

describe('database migrations', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.close();
  });

  it('applies the initial migration once without destroying existing rows', () => {
    migrate(testDatabase.database);
    testDatabase.database
      .prepare('INSERT INTO nationalities (id, name) VALUES (?, ?)')
      .run(1, 'Emirati');

    migrate(testDatabase.database);

    const migrations = testDatabase.database
      .prepare('SELECT version AS name FROM schema_migrations ORDER BY version')
      .all() as NameRow[];
    const nationalityCount = testDatabase.database
      .prepare('SELECT COUNT(*) AS value FROM nationalities')
      .get() as NumberRow;

    expect(migrations.map(({ name }) => name)).toEqual([
      '001_initial.sql',
      '002_local_avatars.sql',
    ]);
    expect(nationalityCount.value).toBe(1);
  });

  it('replaces legacy placeholder avatars without changing custom values', () => {
    testDatabase.database.exec(
      readFileSync(join(__dirname, 'migrations/001_initial.sql'), 'utf8'),
    );
    testDatabase.database.exec(`
      CREATE TABLE schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO schema_migrations (version) VALUES ('001_initial.sql');
    `);
    testDatabase.database
      .prepare("INSERT INTO nationalities (id, name) VALUES (1, 'Emirati')")
      .run();
    const insertUser = testDatabase.database.prepare(`
      INSERT INTO users
        (id, avatar_url, first_name, last_name, age, nationality_id)
      VALUES (?, ?, 'A', 'User', 25, 1)
    `);
    insertUser.run(1, 'https://example.com/avatars/1.png');
    insertUser.run(2, 'https://example.com/avatars/999.png');

    migrate(testDatabase.database);

    expect(
      testDatabase.database
        .prepare('SELECT id, avatar_url FROM users ORDER BY id')
        .all(),
    ).toEqual([
      { id: 1, avatar_url: '/avatars/avatar-4.jpg' },
      { id: 2, avatar_url: 'https://example.com/avatars/999.png' },
    ]);
  });

  it('creates the four domain tables', () => {
    migrate(testDatabase.database);

    const tables = testDatabase.database
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as NameRow[];

    expect(tables.map(({ name }) => name)).toEqual([
      'hobbies',
      'nationalities',
      'schema_migrations',
      'user_hobbies',
      'users',
    ]);
  });

  it('enables foreign key enforcement on every opened connection', () => {
    const foreignKeys = testDatabase.database
      .prepare('PRAGMA foreign_keys')
      .get() as { foreign_keys: number };

    expect(foreignKeys.foreign_keys).toBe(1);
  });

  it('enforces required user values, integer age bounds and nationality references', () => {
    migrate(testDatabase.database);
    const insertUser = testDatabase.database.prepare(`
      INSERT INTO users (avatar_url, first_name, last_name, age, nationality_id)
      VALUES (?, ?, ?, ?, ?)
    `);

    expect(() => insertUser.run('avatar', 'A', 'User', 25, 999)).toThrow(
      /FOREIGN KEY constraint failed/,
    );

    testDatabase.database
      .prepare('INSERT INTO nationalities (name) VALUES (?)')
      .run('Emirati');

    expect(() => insertUser.run(null, 'A', 'User', 25, 1)).toThrow(/NOT NULL/);
    expect(() => insertUser.run('avatar', 'A', 'User', -1, 1)).toThrow(/CHECK/);
    expect(() => insertUser.run('avatar', 'A', 'User', 121, 1)).toThrow(
      /CHECK/,
    );
    expect(() => insertUser.run('avatar', 'A', 'User', 20.5, 1)).toThrow(
      /CHECK/,
    );
  });

  it('enforces case-insensitive, non-empty nationality and hobby names', () => {
    migrate(testDatabase.database);

    for (const table of ['nationalities', 'hobbies']) {
      const insert = testDatabase.database.prepare(
        `INSERT INTO ${table} (name) VALUES (?)`,
      );
      insert.run('Reading');

      expect(() => insert.run('reading')).toThrow(/UNIQUE/);
      expect(() => insert.run('')).toThrow(/CHECK/);
    }
  });

  it('enforces unique user-hobby pairs and cascades both foreign keys', () => {
    migrate(testDatabase.database);
    insertRelationshipFixture(testDatabase.database);
    const insertLink = testDatabase.database.prepare(
      'INSERT INTO user_hobbies (user_id, hobby_id) VALUES (?, ?)',
    );

    expect(() => insertLink.run(1, 1)).toThrow(/UNIQUE/);
    expect(() => insertLink.run(999, 1)).toThrow(/FOREIGN KEY/);

    testDatabase.database.prepare('DELETE FROM users WHERE id = 1').run();
    expect(linkCount(testDatabase.database)).toBe(0);

    testDatabase.database
      .prepare(
        `INSERT INTO users
          (id, avatar_url, first_name, last_name, age, nationality_id)
         VALUES (1, 'avatar', 'A', 'User', 25, 1)`,
      )
      .run();
    insertLink.run(1, 1);
    testDatabase.database.prepare('DELETE FROM hobbies WHERE id = 1').run();
    expect(linkCount(testDatabase.database)).toBe(0);
  });

  it('creates the exact stable-sort and relationship indexes', () => {
    migrate(testDatabase.database);

    expect(
      indexColumns(testDatabase.database, 'idx_users_first_name_id'),
    ).toEqual([
      ['first_name', 'NOCASE'],
      ['id', 'BINARY'],
    ]);
    expect(
      indexColumns(testDatabase.database, 'idx_users_last_name_id'),
    ).toEqual([
      ['last_name', 'NOCASE'],
      ['id', 'BINARY'],
    ]);
    expect(indexColumns(testDatabase.database, 'idx_users_age_id')).toEqual([
      ['age', 'BINARY'],
      ['id', 'BINARY'],
    ]);
    expect(
      indexColumns(testDatabase.database, 'idx_users_nationality_id'),
    ).toEqual([
      ['nationality_id', 'BINARY'],
      ['id', 'BINARY'],
    ]);
    expect(
      indexColumns(testDatabase.database, 'idx_user_hobbies_hobby_user'),
    ).toEqual([
      ['hobby_id', 'BINARY'],
      ['user_id', 'BINARY'],
    ]);
  });
});

function indexColumns(
  database: Database.Database,
  indexName: string,
): [string, string][] {
  return (
    database
      .prepare(`PRAGMA index_xinfo('${indexName}')`)
      .all() as IndexColumnRow[]
  )
    .filter(({ name }) => name !== null)
    .map(({ name, coll }) => [name as string, coll]);
}

function insertRelationshipFixture(database: Database.Database): void {
  database
    .prepare("INSERT INTO nationalities (id, name) VALUES (1, 'Emirati')")
    .run();
  database
    .prepare("INSERT INTO hobbies (id, name) VALUES (1, 'Reading')")
    .run();
  database
    .prepare(
      `INSERT INTO users
        (id, avatar_url, first_name, last_name, age, nationality_id)
       VALUES (1, 'avatar', 'A', 'User', 25, 1)`,
    )
    .run();
  database
    .prepare('INSERT INTO user_hobbies (user_id, hobby_id) VALUES (1, 1)')
    .run();
}

function linkCount(database: Database.Database): number {
  return (
    database
      .prepare('SELECT COUNT(*) AS value FROM user_hobbies')
      .get() as NumberRow
  ).value;
}
