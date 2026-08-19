import { describe, expect, it, vi } from 'vitest';

import { createErrorHandler } from './error-handler';

describe('createErrorHandler', () => {
  it('delegates errors when the response headers have already been sent', () => {
    const status = vi.fn();
    const json = vi.fn();
    const next = vi.fn();
    const error = new Error('stream failed');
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
    expect(next).toHaveBeenCalledWith(error);
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });
});
