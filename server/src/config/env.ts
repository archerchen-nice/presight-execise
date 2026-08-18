import { resolve } from 'node:path';

import { z } from 'zod';

const environmentSchema = z.object({
  DB_PATH: z.string().trim().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
});
const serverDirectory = resolve(__dirname, '../..');

export interface Environment {
  databasePath: string;
  port: number;
}

export function loadEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): Environment {
  const parsed = environmentSchema.parse(source);
  const databasePath =
    parsed.DB_PATH ?? resolve(serverDirectory, 'data/presight.sqlite');

  return {
    databasePath:
      databasePath === ':memory:' ? databasePath : resolve(databasePath),
    port: parsed.PORT,
  };
}
