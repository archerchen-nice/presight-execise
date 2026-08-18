import type { Server } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app';
import { openDatabase } from './database/connection';
import { normalizeRequestId } from './middleware/request-id';

describe('createApp', () => {
  const temporaryDirectories: string[] = [];

  afterEach(() => {
    vi.restoreAllMocks();
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('does not start listening while creating the application', () => {
    const listenSpy = vi
      .spyOn(express.application, 'listen')
      .mockReturnValue({} as Server);

    createApp();

    expect(listenSpy).not.toHaveBeenCalled();
  });

  it('creates an injectable Express application', async () => {
    const app = createApp();

    const response = await request(app).get('/');

    expect(response.status).toBe(404);
  });

  it('reports process and database readiness without exposing internals', async () => {
    const database = openDatabase(':memory:');

    try {
      const response = await request(createApp({ database })).get(
        '/api/health',
      );

      expect(response.status).toBe(200);
      expect(response.headers['x-request-id']).toMatch(
        /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/,
      );
      expect(response.body).toEqual({
        data: {
          status: 'ok',
          database: 'reachable',
        },
      });
      expect(JSON.stringify(response.body)).not.toMatch(
        /sqlite|version|path|config|memory/i,
      );
    } finally {
      database.close();
    }
  });

  it('returns a safe failure when the health database check fails', async () => {
    const database = openDatabase(':memory:');
    database.close();

    const response = await request(
      createApp({ database, logger: { error: () => undefined } }),
    ).get('/api/health');

    expect(response.status).toBe(500);
    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      requestId: response.headers['x-request-id'],
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /sqlite|closed|database connection|stack|path/i,
    );
  });

  it('uses a safe inbound request ID on every API response and error body', async () => {
    const response = await request(createApp())
      .get('/api/missing')
      .set('X-Request-Id', 'client-request_123');

    expect(response.status).toBe(404);
    expect(response.headers['x-request-id']).toBe('client-request_123');
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'API route not found.',
        requestId: 'client-request_123',
      },
    });
  });

  it.each(['contains spaces', 'x'.repeat(65), '<script>'])(
    'replaces unsafe inbound request ID %j',
    async (unsafeRequestId) => {
      const response = await request(createApp())
        .get('/api/missing')
        .set('X-Request-Id', unsafeRequestId);

      const requestId = response.headers['x-request-id'];
      expect(requestId).toMatch(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/);
      expect(requestId).not.toBe(unsafeRequestId);
      expect(response.body.error.requestId).toBe(requestId);
      expect(JSON.stringify(response.body)).not.toContain(unsafeRequestId);
    },
  );

  it('replaces control characters without reflecting them', () => {
    const unsafeRequestId = 'line-break\r\ninjected';
    const requestId = normalizeRequestId(unsafeRequestId);

    expect(requestId).toMatch(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/);
    expect(requestId).not.toContain('\r');
    expect(requestId).not.toContain('\n');
    expect(requestId).not.toBe(unsafeRequestId);
  });

  it('logs unknown failures with an exact safe allowlist through an injected logger', async () => {
    const entries: unknown[] = [];
    const app = createApp({
      getDirectory: () => {
        throw new Error(
          'SQLITE_ERROR SELECT password FROM /private/app.sqlite token=secret',
        );
      },
      database: {} as never,
      logger: { error: (entry) => entries.push(entry) },
    });

    const response = await request(app)
      .get('/api/users?q=private-search')
      .set('Authorization', 'Bearer secret')
      .set('X-Request-Id', 'safe-id');

    expect(response.status).toBe(500);
    expect(entries).toEqual([
      {
        requestId: 'safe-id',
        code: 'INTERNAL_ERROR',
        method: 'GET',
        path: '/api/users',
        category: 'unexpected',
      },
    ]);
    expect(JSON.stringify(entries)).not.toMatch(
      /private-search|Authorization|Bearer|secret|SQLITE|SELECT|password|stack|private\/app/i,
    );
  });

  it('uses a fixed route identifier instead of an attacker-controlled 404 path', async () => {
    const entries: unknown[] = [];
    const response = await request(
      createApp({ logger: { error: (entry) => entries.push(entry) } }),
    )
      .get('/api/reset/s3cr3t-token')
      .set('X-Request-Id', 'safe-id');

    expect(response.status).toBe(404);
    expect(entries).toEqual([
      {
        requestId: 'safe-id',
        code: 'NOT_FOUND',
        method: 'GET',
        path: '/api/*',
        category: 'expected',
      },
    ]);
    expect(JSON.stringify(entries)).not.toContain('s3cr3t-token');
  });

  it('serves built static assets and the client entry document', async () => {
    const staticDir = createStaticFixture();
    const app = createApp({ staticDir });

    const [indexResponse, assetResponse] = await Promise.all([
      request(app).get('/'),
      request(app).get('/app.js'),
    ]);

    expect(indexResponse.status).toBe(200);
    expect(indexResponse.type).toBe('text/html');
    expect(indexResponse.text).toContain('Presight fixture');
    expect(assetResponse.status).toBe(200);
    expect(assetResponse.type).toMatch(/javascript/);
    expect(assetResponse.text).toBe('window.fixture = true;');
  });

  it('returns the client entry document for a non-API GET refresh', async () => {
    const response = await request(
      createApp({ staticDir: createStaticFixture() }),
    )
      .get('/directory/users/42')
      .set('Accept', 'text/html');

    expect(response.status).toBe(200);
    expect(response.type).toBe('text/html');
    expect(response.text).toContain('Presight fixture');
  });

  it.each(['/assets/missing.js', '/assets/missing'])(
    'does not turn missing static asset %s into the client entry document',
    async (assetPath) => {
      const response = await request(
        createApp({ staticDir: createStaticFixture() }),
      )
        .get(assetPath)
        .set('Accept', '*/*');

      expect(response.status).toBe(404);
      expect(response.text).not.toContain('Presight fixture');
    },
  );

  it('keeps unknown API routes as JSON 404 responses when static hosting is enabled', async () => {
    const response = await request(
      createApp({ staticDir: createStaticFixture() }),
    )
      .get('/api/client-route')
      .set('Accept', 'text/html');

    expect(response.status).toBe(404);
    expect(response.type).toMatch(/json/);
    expect(response.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'API route not found.',
    });
  });

  function createStaticFixture(): string {
    const directory = mkdtempSync(join(tmpdir(), 'presight-static-'));
    temporaryDirectories.push(directory);
    writeFileSync(
      join(directory, 'index.html'),
      '<!doctype html><title>Presight fixture</title>',
    );
    writeFileSync(join(directory, 'app.js'), 'window.fixture = true;');
    return directory;
  }
});
