import type { ErrorRequestHandler } from 'express';

import { AppError } from '../errors/app-error';
import { ERROR_CODES } from '../errors/error-codes';
import { consoleLogger, type Logger } from '../logging/logger';

export function createErrorHandler(
  logger: Logger = consoleLogger,
): ErrorRequestHandler {
  return (error, request, response, next) => {
    const knownError = error instanceof AppError;
    const code = knownError ? error.code : ERROR_CODES.internal;
    const requestId = String(response.locals.requestId);
    logger.error({
      requestId,
      code,
      method: request.method,
      path: request.path === '/api/users' ? '/api/users' : '/api/*',
      category: knownError ? 'expected' : 'unexpected',
    });

    if (response.headersSent) {
      const sanitizedError = new Error('An unexpected error occurred.');
      sanitizedError.stack = 'Error: An unexpected error occurred.';
      next(sanitizedError);
      return;
    }

    if (knownError) {
      response.status(error.status).json({
        error: {
          code,
          message: error.message,
          ...(error.fields === undefined ? {} : { fields: error.fields }),
          requestId,
        },
      });
      return;
    }

    response.status(500).json({
      error: {
        code,
        message: 'An unexpected error occurred.',
        requestId,
      },
    });
  };
}

export const errorHandler = createErrorHandler();
