import type { Server } from 'node:http';
import { EventEmitter } from 'node:events';

import type Database from 'better-sqlite3';
import { describe, expect, it, vi } from 'vitest';

import { startServer } from './server';

describe('startServer', () => {
  it('opens and initializes the real database before resolving a listening server', async () => {
    const calls: string[] = [];
    const database = { close: vi.fn() } as unknown as Database.Database;
    const server = new EventEmitter() as Server;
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

    const startup = startServer(dependencies);

    expect(startup).toBeInstanceOf(Promise);
    expect(calls).toEqual(['open', 'initialize', 'listen']);
    expect(dependencies.openDatabase).toHaveBeenCalledWith('/tmp/users.sqlite');
    expect(dependencies.createApp).toHaveBeenCalledWith({ database });
    expect(listen).toHaveBeenCalledWith(3210);

    server.emit('listening');
    await expect(startup).resolves.toEqual({ database, server });
    expect(server.listenerCount('error')).toBe(0);
  });

  it('does not listen and closes the database when initialization fails', async () => {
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

    await expect(startServer(dependencies)).rejects.toThrow(failure);
    expect(listen).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });

  it('rejects and closes the database when listen emits an asynchronous error', async () => {
    const failure = Object.assign(new Error('address already in use'), {
      code: 'EADDRINUSE',
    });
    const close = vi.fn();
    const database = { close } as unknown as Database.Database;
    const server = new EventEmitter() as Server;
    const dependencies = {
      loadEnvironment: vi.fn(() => ({ databasePath: ':memory:', port: 0 })),
      openDatabase: vi.fn(() => database),
      initializeDatabase: vi.fn(() => true),
      createApp: vi.fn(() => ({ listen: vi.fn(() => server) })),
    };

    const startup = startServer(dependencies);
    server.emit('error', failure);

    await expect(startup).rejects.toBe(failure);
    expect(close).toHaveBeenCalledOnce();
    expect(server.listenerCount('listening')).toBe(0);
  });

  it('resolves when listen returns a server that is already listening', async () => {
    const database = { close: vi.fn() } as unknown as Database.Database;
    const server = Object.assign(new EventEmitter(), {
      listening: false,
    }) as Server;
    const dependencies = {
      loadEnvironment: vi.fn(() => ({ databasePath: ':memory:', port: 0 })),
      openDatabase: vi.fn(() => database),
      initializeDatabase: vi.fn(() => true),
      createApp: vi.fn(() => ({
        listen: vi.fn(() => {
          Object.defineProperty(server, 'listening', { value: true });
          server.emit('listening');
          return server;
        }),
      })),
    };

    const startup = startServer(dependencies);
    const result = await Promise.race([
      startup,
      new Promise<'timeout'>((resolve) =>
        setTimeout(() => resolve('timeout'), 25),
      ),
    ]);

    expect(result).toEqual({ database, server });
  });
});
