import type Database from 'better-sqlite3';
import { Router } from 'express';

import {
  createListUsersController,
  type GetUserDirectory,
} from './user.controller';

export function createUserRouter(
  database: Database.Database,
  directoryQuery?: GetUserDirectory,
): Router {
  const router = Router();
  router.get('/', createListUsersController(database, directoryQuery));
  return router;
}
