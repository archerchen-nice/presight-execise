import { describe, expect, it, vi } from 'vitest';

import { createErrorHandler } from './error-handler';

describe('createErrorHandler', () => {
  it('safely logs errors when the response headers have already been sent', () => {
    const entries: unknown[] = [];
    const next = vi.fn();
    const response = {
      headersSent: true,
      locals: { requestId: 'request-id' },
      status: vi.fn(),
      json: vi.fn(),
    };

    createErrorHandler({ error: (entry) => entries.push(entry) })(
      new Error('SQLITE_ERROR token=secret-token /private/app.sqlite'),
      { method: 'GET', path: '/api/users' } as never,
      response as never,
      next,
    );

    expect(entries).toEqual([
      {
        requestId: 'request-id',
        code: 'INTERNAL_ERROR',
        method: 'GET',
        path: '/api/users',
        category: 'unexpected',
      },
    ]);
    expect(JSON.stringify(entries)).not.toMatch(
      /secret-token|private\/app\.sqlite/i,
    );
  });

  it('delegates a sanitized error when the response headers have already been sent', () => {
    const status = vi.fn();
    const json = vi.fn();
    const next = vi.fn();
    const error = new Error(
      'SQLITE_ERROR token=secret-token /private/app.sqlite',
    );
    const response = {
      headersSent: true,
      locals: { requestId: 'request-id' },
      status,
      json,
    };

    status.mockReturnValue(response);

    createErrorHandler({ error: vi.fn() })(
      error,
      { method: 'GET', path: '/api/users' } as never,
      response as never,
      next,
    );

    expect(next).toHaveBeenCalledOnce();
    const forwardedError: unknown = next.mock.calls[0]?.[0];
    expect(forwardedError).toBeInstanceOf(Error);
    expect(forwardedError).not.toBe(error);
    if (!(forwardedError instanceof Error)) {
      throw new TypeError('Expected an Error to be forwarded');
    }
    expect(forwardedError).not.toHaveProperty('cause');
    expect(
      `${forwardedError.message}\n${forwardedError.stack}\n${forwardedError.toString()}`,
    ).not.toMatch(/secret-token|private\/app\.sqlite/i);
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });
});
