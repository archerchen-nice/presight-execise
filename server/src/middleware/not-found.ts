import type { RequestHandler } from 'express';

import { AppError } from '../errors/app-error';
import { ERROR_CODES } from '../errors/error-codes';

export const apiNotFound: RequestHandler = (_request, _response, next) => {
  next(new AppError(404, ERROR_CODES.notFound, 'API route not found.'));
};
