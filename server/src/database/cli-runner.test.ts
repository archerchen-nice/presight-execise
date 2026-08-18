import type Database from 'better-sqlite3';
import { describe, expect, it, vi } from 'vitest';

import { runDatabaseCli, type DatabaseCliDependencies } from './cli-runner';

describe('runDatabaseCli', () => {
  it.each([
    ['missing', undefined],
    ['unknown', 'not-a-command'],
  ])(
    'rejects a %s command before loading configuration or opening SQLite',
    (_, command) => {
      const dependencies = dependencySpies();

      expect(() => runDatabaseCli(command, dependencies)).toThrow(
        /Unknown database command/,
      );
      expect(dependencies.loadEnvironment).not.toHaveBeenCalled();
      expect(dependencies.openDatabase).not.toHaveBeenCalled();
      expect(dependencies.migrate).not.toHaveBeenCalled();
      expect(dependencies.seed).not.toHaveBeenCalled();
      expect(dependencies.resetDatabase).not.toHaveBeenCalled();
    },
  );
});

function dependencySpies(): DatabaseCliDependencies {
  return {
    loadEnvironment: vi.fn(() => ({ databasePath: ':memory:' })),
    openDatabase: vi.fn(
      () => ({ close: vi.fn() }) as unknown as Database.Database,
    ),
    migrate: vi.fn(),
    seed: vi.fn(),
    resetDatabase: vi.fn(),
  };
}
