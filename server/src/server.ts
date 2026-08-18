import type Database from 'better-sqlite3';
import type { Server } from 'node:http';

import { createApp } from './app';
import { loadEnvironment, type Environment } from './config/env';
import { openDatabase } from './database/connection';
import { initializeDatabase } from './startup/initialize';

interface ListeningApplication {
  listen: (port: number, callback: () => void) => Server;
}

export interface ServerDependencies {
  loadEnvironment: () => Environment;
  openDatabase: (path: string) => Database.Database;
  initializeDatabase: (database: Database.Database) => boolean;
  createApp: (options: { database: Database.Database }) => ListeningApplication;
}

const defaultDependencies: ServerDependencies = {
  loadEnvironment,
  openDatabase,
  initializeDatabase,
  createApp,
};

export function startServer(
  dependencies: ServerDependencies = defaultDependencies,
): {
  database: Database.Database;
  server: Server;
} {
  const environment = dependencies.loadEnvironment();
  const database = dependencies.openDatabase(environment.databasePath);

  try {
    dependencies.initializeDatabase(database);
    const server = dependencies
      .createApp({ database })
      .listen(environment.port, () => {
        console.log(`Server listening on port ${environment.port}`);
      });
    return { database, server };
  } catch (error) {
    database.close();
    throw error;
  }
}

if (require.main === module) {
  startServer();
}
