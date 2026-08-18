import type Database from 'better-sqlite3';

export interface DatabaseCliDependencies {
  loadEnvironment: () => { databasePath: string };
  openDatabase: (path: string) => Database.Database;
  migrate: (database: Database.Database) => void;
  seed: (database: Database.Database) => boolean;
  resetDatabase: (database: Database.Database) => void;
}

export function runDatabaseCli(
  command: string | undefined,
  dependencies: DatabaseCliDependencies,
): void {
  if (command !== 'migrate' && command !== 'seed' && command !== 'reset') {
    throw new Error(`Unknown database command: ${command ?? '(missing)'}`);
  }

  const { databasePath } = dependencies.loadEnvironment();
  const database = dependencies.openDatabase(databasePath);

  try {
    if (command === 'migrate') {
      dependencies.migrate(database);
    } else if (command === 'seed') {
      dependencies.migrate(database);
      dependencies.seed(database);
    } else {
      dependencies.resetDatabase(database);
    }
  } finally {
    database.close();
  }
}
