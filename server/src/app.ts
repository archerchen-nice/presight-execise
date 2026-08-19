import type Database from 'better-sqlite3';
import { extname } from 'node:path';
import express, { type Express } from 'express';

import type { Logger } from './logging/logger';
import { createErrorHandler } from './middleware/error-handler';
import { apiNotFound } from './middleware/not-found';
import { requestId } from './middleware/request-id';
import { createFilterDictionaryRouter } from './modules/dictionary/filter.routes';
import { createHealthRouter } from './modules/health/health.routes';
import type { GetUserDirectory } from './modules/users/user.controller';
import { createUserRouter } from './modules/users/user.routes';

export interface AppOptions {
  database?: Database.Database;
  getDirectory?: GetUserDirectory;
  logger?: Logger;
  staticDir?: string;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', requestId);

  if (options.database === undefined) {
    app.get('/api/health', (_request, _response, next) => {
      next(new Error('Database dependency is not configured.'));
    });
    app.get('/api/users', (_request, _response, next) => {
      next(new Error('Database dependency is not configured.'));
    });
    app.get('/api/dictionary/filter', (_request, _response, next) => {
      next(new Error('Database dependency is not configured.'));
    });
  } else {
    app.use('/api/health', createHealthRouter(options.database));
    app.use(
      '/api/dictionary/filter',
      createFilterDictionaryRouter(options.database),
    );
    app.use(
      '/api/users',
      createUserRouter(options.database, options.getDirectory),
    );
  }

  app.use('/api', apiNotFound);

  if (options.staticDir !== undefined) {
    app.use(express.static(options.staticDir));
    app.use((request, response, next) => {
      if (
        (request.method !== 'GET' && request.method !== 'HEAD') ||
        request.path.startsWith('/assets/') ||
        extname(request.path) !== ''
      ) {
        next();
        return;
      }

      response.sendFile('index.html', { root: options.staticDir }, (error) => {
        if (error !== undefined) next(error);
      });
    });
  }

  app.use(createErrorHandler(options.logger));
  return app;
}
