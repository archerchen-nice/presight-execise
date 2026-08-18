import { ApiError } from '../../../shared/api-error';
import type {
  DirectoryPagination,
  DirectoryQuery,
  DirectoryUser,
  FacetValue,
  UserDirectoryResponse,
} from './types';

const INVALID_RESPONSE_MESSAGE = 'The server returned an invalid response.';
const SAFE_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const SAFE_SERVER_MESSAGES = {
  INVALID_QUERY: 'The query parameters are invalid.',
  NOT_FOUND: 'API route not found.',
  INTERNAL_ERROR: 'An unexpected error occurred.',
} as const;

export async function getUsers(
  query: DirectoryQuery,
  page = 1,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<UserDirectoryResponse> {
  let response: Response;
  try {
    response = await fetcher(buildUsersUrl(query, page), {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    throw new ApiError(
      'Unable to connect to the user directory.',
      undefined,
      'NETWORK_ERROR',
    );
  }
  const payload = await readJson(response, response.ok);

  if (!response.ok) {
    const serverError = parseServerError(payload);
    throw new ApiError(
      serverError?.message ?? 'Unable to load the user directory.',
      response.status,
      serverError?.code ?? 'HTTP_ERROR',
      serverError?.requestId,
    );
  }

  if (!isRecord(payload) || !isDirectoryResponse(payload.data)) {
    throw invalidResponseError(response.status);
  }

  return payload.data;
}

function buildUsersUrl(query: DirectoryQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  for (const nationality of query.nationalities) {
    params.append('nationality', nationality);
  }
  for (const hobby of query.hobbies) params.append('hobby', hobby);
  params.set('sort', query.sort);
  params.set('direction', query.direction);
  params.set('page', String(page));
  params.set('pageSize', '40');
  return `/api/users?${params.toString()}`;
}

async function readJson(
  response: Response,
  requireValidJson: boolean,
): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    if (requireValidJson) throw invalidResponseError(response.status);
    return undefined;
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function invalidResponseError(status?: number): ApiError {
  return new ApiError(INVALID_RESPONSE_MESSAGE, status, 'INVALID_RESPONSE');
}

function parseServerError(
  payload: unknown,
): { code: string; message: string; requestId: string } | undefined {
  if (!isRecord(payload) || !isRecord(payload.error)) return undefined;
  const { code, message, requestId } = payload.error;
  if (
    !isString(code) ||
    !isString(message) ||
    !isString(requestId) ||
    !SAFE_REQUEST_ID.test(requestId) ||
    !Object.hasOwn(SAFE_SERVER_MESSAGES, code)
  ) {
    return undefined;
  }
  return {
    code,
    message: SAFE_SERVER_MESSAGES[code as keyof typeof SAFE_SERVER_MESSAGES],
    requestId,
  };
}

function isDirectoryResponse(value: unknown): value is UserDirectoryResponse {
  if (!hasExactKeys(value, ['users', 'pagination', 'query', 'facets'])) {
    return false;
  }
  return (
    Array.isArray(value.users) &&
    value.users.every(isDirectoryUser) &&
    isPagination(value.pagination) &&
    isQuery(value.query) &&
    hasExactKeys(value.facets, ['nationalities', 'hobbies']) &&
    Array.isArray(value.facets.nationalities) &&
    value.facets.nationalities.every(isFacetValue) &&
    Array.isArray(value.facets.hobbies) &&
    value.facets.hobbies.every(isFacetValue)
  );
}

function isDirectoryUser(value: unknown): value is DirectoryUser {
  return (
    hasExactKeys(value, [
      'id',
      'avatar',
      'firstName',
      'lastName',
      'age',
      'nationality',
      'hobbies',
    ]) &&
    isIntegerAtLeast(value.id, 1) &&
    isString(value.avatar) &&
    isString(value.firstName) &&
    isString(value.lastName) &&
    isIntegerAtLeast(value.age, 0) &&
    isString(value.nationality) &&
    isStringArray(value.hobbies)
  );
}

function isPagination(value: unknown): value is DirectoryPagination {
  return (
    hasExactKeys(value, [
      'page',
      'pageSize',
      'total',
      'totalPages',
      'hasNextPage',
    ]) &&
    isIntegerAtLeast(value.page, 1) &&
    isIntegerAtLeast(value.pageSize, 1) &&
    isIntegerAtLeast(value.total, 0) &&
    isIntegerAtLeast(value.totalPages, 0) &&
    typeof value.hasNextPage === 'boolean'
  );
}

function isQuery(value: unknown): value is DirectoryQuery {
  return (
    hasExactKeys(value, [
      'q',
      'nationalities',
      'hobbies',
      'sort',
      'direction',
    ]) &&
    isString(value.q) &&
    isStringArray(value.nationalities) &&
    isStringArray(value.hobbies) &&
    isOneOf(value.sort, ['first_name', 'last_name', 'age', 'nationality']) &&
    isOneOf(value.direction, ['asc', 'desc'])
  );
}

function isFacetValue(value: unknown): value is FacetValue {
  return (
    hasExactKeys(value, ['value', 'count']) &&
    isString(value.value) &&
    isIntegerAtLeast(value.count, 0)
  );
}

function hasExactKeys<T extends string>(
  value: unknown,
  keys: readonly T[],
): value is Record<T, unknown> {
  if (!isRecord(value)) return false;
  const actualKeys = Object.keys(value);
  return (
    actualKeys.length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isIntegerAtLeast(value: unknown, minimum: number): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= minimum
  );
}

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return typeof value === 'string' && allowed.includes(value as T);
}
