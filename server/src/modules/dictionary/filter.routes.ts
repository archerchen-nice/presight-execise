import type Database from 'better-sqlite3';
import { Router } from 'express';

interface NameRow {
  name: string;
}

export function createFilterDictionaryRouter(
  database: Database.Database,
): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    response.json({
      data: {
        nationalities: findNames(database, 'nationalities'),
        hobbies: findNames(database, 'hobbies'),
      },
    });
  });

  return router;
}

function findNames(
  database: Database.Database,
  table: 'nationalities' | 'hobbies',
): string[] {
  const rows = database
    .prepare(`SELECT name FROM ${table} ORDER BY name COLLATE NOCASE, id`)
    .all() as NameRow[];
  return rows.map(({ name }) => name);
}
