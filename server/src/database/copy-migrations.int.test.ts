import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { openDatabase } from './connection';
import { copyMigrations } from './copy-migrations';
import { migrate } from './migrate';

describe('copyMigrations', () => {
  const temporaryDirectories: string[] = [];

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('packages every migration version and removes stale build artifacts', () => {
    const source = temporaryDirectory('source');
    const destination = temporaryDirectory('destination');
    writeFileSync(join(source, '001_initial.sql'), 'SELECT 1;');
    writeFileSync(join(source, '002_later.sql'), 'SELECT 2;');
    writeFileSync(join(destination, '000_stale.sql'), 'SELECT 0;');

    copyMigrations(source, destination);

    expect(readFileSync(join(destination, '001_initial.sql'), 'utf8')).toBe(
      'SELECT 1;',
    );
    expect(readFileSync(join(destination, '002_later.sql'), 'utf8')).toBe(
      'SELECT 2;',
    );
    expect(() =>
      readFileSync(join(destination, '000_stale.sql'), 'utf8'),
    ).toThrow();

    const databaseDirectory = temporaryDirectory('database');
    const database = openDatabase(join(databaseDirectory, 'built.sqlite'));
    try {
      migrate(database, destination);
      expect(
        database
          .prepare('SELECT version FROM schema_migrations ORDER BY version')
          .all(),
      ).toEqual([{ version: '001_initial.sql' }, { version: '002_later.sql' }]);
    } finally {
      database.close();
    }
  });

  function temporaryDirectory(label: string): string {
    const directory = mkdtempSync(join(tmpdir(), `presight-${label}-`));
    temporaryDirectories.push(directory);
    return directory;
  }
});
