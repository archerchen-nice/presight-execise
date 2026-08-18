import type Database from 'better-sqlite3';
import express, { type Express } from 'express';

import type { Logger } from './logging/logger';
import { createErrorHandler } from './middleware/error-handler';
import { apiNotFound } from './middleware/not-found';
import { requestId } from './middleware/request-id';
import type { GetUserDirectory } from './modules/users/user.controller';
import { createUserRouter } from './modules/users/user.routes';

export interface AppOptions {
  database?: Database.Database;
  getDirectory?: GetUserDirectory;
  logger?: Logger;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', requestId);

  if (options.database === undefined) {
    app.get('/api/users', (_request, _response, next) => {
      next(new Error('Database dependency is not configured.'));
    });
  } else {
    app.use(
      '/api/users',
      createUserRouter(options.database, options.getDirectory),
    );
  }

  app.use('/api', apiNotFound);
  app.use(createErrorHandler(options.logger));
  return app;
}
