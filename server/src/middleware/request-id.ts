import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

const SAFE_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

export function normalizeRequestId(value: unknown): string {
  return typeof value === 'string' && SAFE_REQUEST_ID.test(value)
    ? value
    : randomUUID();
}

export const requestId: RequestHandler = (request, response, next) => {
  const id = normalizeRequestId(request.get('X-Request-Id'));
  response.locals.requestId = id;
  response.set('X-Request-Id', id);
  next();
};
