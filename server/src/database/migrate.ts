import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type Database from 'better-sqlite3';

const migrationsDirectory = join(__dirname, 'migrations');
const migrationFilePattern = /^\d{3}_[a-z0-9_]+\.sql$/;

export function migrate(
  database: Database.Database,
  directory = migrationsDirectory,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY
    )
  `);

  const appliedVersions = new Set(
    (
      database.prepare('SELECT version FROM schema_migrations').all() as Array<{
        version: string;
      }>
    ).map(({ version }) => version),
  );
  const recordMigration = database.prepare(
    'INSERT INTO schema_migrations (version) VALUES (?)',
  );
  const applyMigration = database.transaction(
    (version: string, sql: string) => {
      database.exec(sql);
      recordMigration.run(version);
    },
  );

  for (const version of readdirSync(directory).filter(isMigrationFile).sort()) {
    if (!appliedVersions.has(version)) {
      applyMigration(version, readFileSync(join(directory, version), 'utf8'));
    }
  }
}

function isMigrationFile(fileName: string): boolean {
  return migrationFilePattern.test(fileName);
}
