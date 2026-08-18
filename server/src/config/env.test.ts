import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { loadEnvironment } from './env';

describe('loadEnvironment', () => {
  const originalWorkingDirectory = process.cwd();
  const serverDirectory = resolve(__dirname, '../..');
  const workspaceDirectory = resolve(serverDirectory, '..');

  afterEach(() => {
    process.chdir(originalWorkingDirectory);
  });

  it('uses the same server-relative default database path from either workspace cwd', () => {
    process.chdir(workspaceDirectory);
    const fromWorkspace = loadEnvironment({}).databasePath;

    process.chdir(serverDirectory);
    const fromServer = loadEnvironment({}).databasePath;

    expect(fromWorkspace).toBe(join(serverDirectory, 'data/presight.sqlite'));
    expect(fromServer).toBe(fromWorkspace);
  });

  it('preserves the SQLite in-memory database sentinel', () => {
    expect(loadEnvironment({ DB_PATH: ':memory:' }).databasePath).toBe(
      ':memory:',
    );
  });
});
