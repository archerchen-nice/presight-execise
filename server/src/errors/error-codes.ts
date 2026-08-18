export const ERROR_CODES = {
  invalidQuery: 'INVALID_QUERY',
  notFound: 'NOT_FOUND',
  internal: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
