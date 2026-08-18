import type { Server } from 'node:http';

import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app';
import { normalizeRequestId } from './middleware/request-id';

describe('createApp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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
});
