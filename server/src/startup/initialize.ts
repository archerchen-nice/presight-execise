import type Database from 'better-sqlite3';

import { migrate } from '../database/migrate';
import { seed } from '../database/seed';

export interface InitializeDependencies {
  migrate: (database: Database.Database) => void;
  seed: (database: Database.Database) => boolean;
}

const defaultDependencies: InitializeDependencies = { migrate, seed };

export function initializeDatabase(
  database: Database.Database,
  dependencies: InitializeDependencies = defaultDependencies,
): boolean {
  dependencies.migrate(database);
  return dependencies.seed(database);
}
