import type { Server } from 'node:http';

import type Database from 'better-sqlite3';
import { describe, expect, it, vi } from 'vitest';

import { startServer } from './server';

describe('startServer', () => {
  it('opens and initializes the real database before listening', () => {
    const calls: string[] = [];
    const database = { close: vi.fn() } as unknown as Database.Database;
    const server = {} as Server;
    const listen = vi.fn(() => {
      calls.push('listen');
      return server;
    });
    const dependencies = {
      loadEnvironment: vi.fn(() => ({
        databasePath: '/tmp/users.sqlite',
        port: 3210,
      })),
      openDatabase: vi.fn(() => {
        calls.push('open');
        return database;
      }),
      initializeDatabase: vi.fn(() => {
        calls.push('initialize');
        return true;
      }),
      createApp: vi.fn(() => ({ listen })),
    };

    expect(startServer(dependencies)).toEqual({ database, server });
    expect(calls).toEqual(['open', 'initialize', 'listen']);
    expect(dependencies.openDatabase).toHaveBeenCalledWith('/tmp/users.sqlite');
    expect(dependencies.createApp).toHaveBeenCalledWith({ database });
    expect(listen).toHaveBeenCalledWith(3210, expect.any(Function));
  });

  it('does not listen and closes the database when initialization fails', () => {
    const failure = new Error('migration failed');
    const close = vi.fn();
    const database = { close } as unknown as Database.Database;
    const listen = vi.fn();
    const dependencies = {
      loadEnvironment: vi.fn(() => ({ databasePath: ':memory:', port: 3000 })),
      openDatabase: vi.fn(() => database),
      initializeDatabase: vi.fn(() => {
        throw failure;
      }),
      createApp: vi.fn(() => ({ listen })),
    };

    expect(() => startServer(dependencies)).toThrow(failure);
    expect(listen).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });
});
