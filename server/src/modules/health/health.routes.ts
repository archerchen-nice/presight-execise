import type Database from 'better-sqlite3';
import { Router } from 'express';

export function createHealthRouter(database: Database.Database): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    database.prepare('SELECT 1').get();
    response.json({
      data: {
        status: 'ok',
        database: 'reachable',
      },
    });
  });

  return router;
}
