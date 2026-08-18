import type Database from 'better-sqlite3';
import type { RequestHandler } from 'express';

import { parseUserQuery } from './user-query.validation';
import { getUserDirectory } from './user.service';

export type GetUserDirectory = typeof getUserDirectory;

export function createListUsersController(
  database: Database.Database,
  directoryQuery: GetUserDirectory = getUserDirectory,
): RequestHandler {
  return (request, response, next) => {
    try {
      const query = parseUserQuery(request.query as Record<string, unknown>);
      response.json({ data: directoryQuery(database, query) });
    } catch (error) {
      next(error);
    }
  };
}
