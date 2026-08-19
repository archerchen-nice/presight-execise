import { ApiError } from '../../../shared/api-error';

export interface FilterDictionary {
  nationalities: string[];
  hobbies: string[];
}

export async function getFilterDictionary(
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<FilterDictionary> {
  let response: Response;
  try {
    response = await fetcher('/api/dictionary/filter', {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to load filter options.',
      undefined,
      'NETWORK_ERROR',
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw invalidResponse(response.status);
  }

  if (!response.ok) {
    throw new ApiError(
      'Unable to load filter options.',
      response.status,
      'HTTP_ERROR',
    );
  }
  if (!isFilterDictionaryPayload(payload)) {
    throw invalidResponse(response.status);
  }
  return payload.data;
}

function isFilterDictionaryPayload(
  value: unknown,
): value is { data: FilterDictionary } {
  if (!isRecord(value) || !hasExactKeys(value, ['data'])) return false;
  const data = value.data;
  return (
    isRecord(data) &&
    hasExactKeys(data, ['nationalities', 'hobbies']) &&
    isStringArray(data.nationalities) &&
    isStringArray(data.hobbies)
  );
}

function hasExactKeys(value: Record<string, unknown>, keys: string[]) {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => key in value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function invalidResponse(status: number) {
  return new ApiError(
    'The server returned an invalid response.',
    status,
    'INVALID_RESPONSE',
  );
}
