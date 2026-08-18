import type Database from 'better-sqlite3';

import { migrate } from './migrate';
import { seed } from './seed';

export function resetDatabase(database: Database.Database): void {
  database.exec(`
    DROP TABLE IF EXISTS user_hobbies;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS hobbies;
    DROP TABLE IF EXISTS nationalities;
    DROP TABLE IF EXISTS schema_migrations;
  `);

  migrate(database);
  seed(database);
}
