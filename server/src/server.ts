import type Database from 'better-sqlite3';
import type { Server } from 'node:http';
import { resolve } from 'node:path';

import { createApp } from './app';
import { loadEnvironment, type Environment } from './config/env';
import { openDatabase } from './database/connection';
import { initializeDatabase } from './startup/initialize';

interface ListeningApplication {
  listen: (port: number) => Server;
}

export interface ServerDependencies {
  loadEnvironment: () => Environment;
  openDatabase: (path: string) => Database.Database;
  initializeDatabase: (
    database: Database.Database,
  ) => boolean | void | Promise<boolean | void>;
  createApp: (options: {
    database: Database.Database;
    staticDir: string;
  }) => ListeningApplication;
}

const defaultDependencies: ServerDependencies = {
  loadEnvironment,
  openDatabase,
  initializeDatabase,
  createApp,
};
const clientStaticDirectory = resolve(__dirname, '../../client/dist');

export async function startServer(
  dependencies: ServerDependencies = defaultDependencies,
): Promise<{
  database: Database.Database;
  server: Server;
}> {
  const environment = dependencies.loadEnvironment();
  const database = dependencies.openDatabase(environment.databasePath);

  try {
    await dependencies.initializeDatabase(database);
    const server = dependencies
      .createApp({ database, staticDir: clientStaticDirectory })
      .listen(environment.port);
    await waitForListening(server);
    console.log(`Server listening on port ${environment.port}`);
    return { database, server };
  } catch (error) {
    database.close();
    throw error;
  }
}

function waitForListening(server: Server): Promise<void> {
  if (server.listening) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    const onError = (error: Error) => {
      server.off('listening', onListening);
      reject(error);
    };

    server.once('listening', onListening);
    server.once('error', onError);
  });
}

if (require.main === module) {
  void startServer().catch(() => {
    console.error('Server failed to start.');
    process.exitCode = 1;
  });
}
