import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type Database from 'better-sqlite3';

import { openDatabase } from '../database/connection';

export interface TestDatabase {
  database: Database.Database;
  path: string;
  close: () => void;
}

export function createTestDatabase(): TestDatabase {
  const directory = mkdtempSync(join(tmpdir(), 'presight-db-'));
  const path = join(directory, 'test.sqlite');
  const database = openDatabase(path);

  return {
    database,
    path,
    close: () => {
      database.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
