import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

import Database from 'better-sqlite3';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { copyMigrations } from './copy-migrations';

const serverDirectory = resolve(__dirname, '../..');
const sourceMigrations = join(serverDirectory, 'src/database/migrations');
const workspaceNodeModules = resolve(serverDirectory, '../node_modules');

describe('built database CLI', () => {
  const temporaryDirectories: string[] = [];
  let builtServerDirectory: string;
  let distDirectory: string;
  let builtCli: string;

  beforeAll(() => {
    builtServerDirectory = temporaryDirectory('built-server');
    distDirectory = join(builtServerDirectory, 'dist');
    builtCli = join(distDirectory, 'database/cli.js');
    execFileSync(
      'corepack',
      ['yarn', 'tsc', '-p', 'tsconfig.build.json', '--outDir', distDirectory],
      {
        cwd: serverDirectory,
        stdio: 'pipe',
      },
    );
    copyMigrations(
      sourceMigrations,
      join(distDirectory, 'database/migrations'),
    );
  });

  afterAll(() => {
    for (const directory of temporaryDirectories) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('builds current migrations and runs migrate then seed against a temporary database', () => {
    const directory = temporaryDirectory('database');
    const databasePath = join(directory, 'users.sqlite');

    runBuiltCli('migrate', databasePath);
    expect(readdirSync(join(distDirectory, 'database/migrations'))).toContain(
      '001_initial.sql',
    );
    expect(tableNames(databasePath)).toEqual([
      'hobbies',
      'nationalities',
      'schema_migrations',
      'user_hobbies',
      'users',
    ]);

    runBuiltCli('seed', databasePath);
    const database = new Database(databasePath, { readonly: true });
    try {
      expect(
        database.prepare('SELECT COUNT(*) AS count FROM users').get(),
      ).toEqual({ count: 240 });
      expect(
        database
          .prepare('SELECT COUNT(*) AS count FROM schema_migrations')
          .get(),
      ).toEqual({ count: 1 });
    } finally {
      database.close();
    }
  });

  it.each([
    ['missing', undefined],
    ['unknown', 'not-a-command'],
  ])(
    'rejects a %s command without creating any database path',
    (_, command) => {
      const directory = temporaryDirectory('invalid-command');
      const databaseDirectory = join(directory, 'must-not-exist');
      const databasePath = join(databaseDirectory, 'users.sqlite');
      const args = command === undefined ? [builtCli] : [builtCli, command];

      const explicitPathResult = spawnSync(process.execPath, args, {
        cwd: builtServerDirectory,
        env: builtEnvironment({ DB_PATH: databasePath }),
        encoding: 'utf8',
      });

      expect(explicitPathResult.status).not.toBe(0);
      expect(explicitPathResult.stderr).toMatch(/Unknown database command/);
      expect(existsSync(databaseDirectory)).toBe(false);
      expect(existsSync(databasePath)).toBe(false);

      const environmentWithoutDatabasePath = builtEnvironment();
      delete environmentWithoutDatabasePath.DB_PATH;
      const defaultPathResult = spawnSync(process.execPath, args, {
        cwd: builtServerDirectory,
        env: environmentWithoutDatabasePath,
        encoding: 'utf8',
      });

      expect(defaultPathResult.status).not.toBe(0);
      expect(defaultPathResult.stderr).toMatch(/Unknown database command/);
      expect(existsSync(join(builtServerDirectory, 'data'))).toBe(false);
    },
  );

  function temporaryDirectory(label: string): string {
    const directory = mkdtempSync(join(tmpdir(), `presight-cli-${label}-`));
    temporaryDirectories.push(directory);
    return directory;
  }

  function runBuiltCli(command: string, databasePath: string): void {
    execFileSync(process.execPath, [builtCli, command], {
      cwd: builtServerDirectory,
      env: builtEnvironment({ DB_PATH: databasePath }),
      stdio: 'pipe',
    });
  }
});

function builtEnvironment(
  overrides: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_PATH: [workspaceNodeModules, process.env.NODE_PATH]
      .filter(Boolean)
      .join(delimiter),
    ...overrides,
  };
}

function tableNames(databasePath: string): string[] {
  const database = new Database(databasePath, { readonly: true });
  try {
    return (
      database
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )
        .all() as Array<{ name: string }>
    ).map(({ name }) => name);
  } finally {
    database.close();
  }
}
