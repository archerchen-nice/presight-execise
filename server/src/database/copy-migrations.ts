import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function copyMigrations(
  source = join(__dirname, '../../src/database/migrations'),
  destination = join(__dirname, 'migrations'),
): void {
  if (resolve(source) === resolve(destination)) {
    throw new Error(
      'Migration source and destination must be different directories',
    );
  }

  rmSync(destination, { recursive: true, force: true });
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true, errorOnExist: true });
}

if (require.main === module) {
  copyMigrations();
}
