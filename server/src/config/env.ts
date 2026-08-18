import { resolve } from 'node:path';

import { z } from 'zod';

const environmentSchema = z.object({
  DB_PATH: z.string().trim().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
});

export interface Environment {
  databasePath: string;
  port: number;
}

export function loadEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): Environment {
  const parsed = environmentSchema.parse(source);

  return {
    databasePath: resolve(parsed.DB_PATH ?? 'data/presight.sqlite'),
    port: parsed.PORT,
  };
}
