import type { DirectoryQuery } from '../api/types';

const SORT_FIELDS = ['first_name', 'last_name', 'age', 'nationality'] as const;
const DIRECTIONS = ['asc', 'desc'] as const;
const MAX_QUERY_LENGTH = 100;
const MAX_FILTER_LENGTH = 80;
const MAX_FILTER_VALUES = 50;

export const DEFAULT_DIRECTORY_QUERY: DirectoryQuery = {
  q: '',
  nationalities: [],
  hobbies: [],
  sort: 'first_name',
  direction: 'asc',
};

export interface ParsedDirectoryQuery {
  query: DirectoryQuery;
  canonicalSearch: string;
  isCanonical: boolean;
}

export function parseDirectoryQuery(
  searchParams: URLSearchParams,
): ParsedDirectoryQuery {
  const query: DirectoryQuery = {
    q: firstValidQuery(searchParams.getAll('q')),
    nationalities: normalizeRepeated(searchParams.getAll('nationality')),
    hobbies: normalizeRepeated(searchParams.getAll('hobby')),
    sort: parseChoice(searchParams.get('sort'), SORT_FIELDS, 'first_name'),
    direction: parseChoice(searchParams.get('direction'), DIRECTIONS, 'asc'),
  };
  const canonicalSearch = serializeDirectoryQuery(query);

  return {
    query,
    canonicalSearch,
    isCanonical: searchParams.toString() === canonicalSearch,
  };
}

export function serializeDirectoryQuery(query: DirectoryQuery): string {
  const params = new URLSearchParams();
  const q = normalizeQueryValue(query.q);
  if (q) params.set('q', q);

  appendRepeated(params, 'nationality', normalizeRepeated(query.nationalities));
  appendRepeated(params, 'hobby', normalizeRepeated(query.hobbies));

  if (SORT_FIELDS.includes(query.sort) && query.sort !== 'first_name') {
    params.set('sort', query.sort);
  }
  if (DIRECTIONS.includes(query.direction) && query.direction !== 'asc') {
    params.set('direction', query.direction);
  }

  return params.toString();
}

function firstValidQuery(values: string[]): string {
  for (const value of values) {
    const normalized = normalizeQueryValue(value);
    if (normalized) return normalized;
  }
  return '';
}

function normalizeQueryValue(value: string): string {
  const normalized = value.trim();
  return normalized.length <= MAX_QUERY_LENGTH ? normalized : '';
}

function normalizeRepeated(values: readonly string[]): string[] {
  const unique = new Map<string, string>();

  for (const value of values) {
    const normalized = value.trim();
    if (normalized.length === 0 || normalized.length > MAX_FILTER_LENGTH) {
      continue;
    }
    const key = normalized.toLocaleLowerCase('en-US');
    if (!unique.has(key)) unique.set(key, normalized);
  }

  return [...unique.values()]
    .sort((left, right) =>
      left.localeCompare(right, 'en-US', { sensitivity: 'base' }),
    )
    .slice(0, MAX_FILTER_VALUES);
}

function parseChoice<const T extends readonly string[]>(
  value: string | null,
  choices: T,
  fallback: T[number],
): T[number] {
  return value !== null && choices.includes(value) ? value : fallback;
}

function appendRepeated(
  params: URLSearchParams,
  name: string,
  values: readonly string[],
) {
  for (const value of values) params.append(name, value);
}
