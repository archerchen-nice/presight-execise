import { AppError } from '../../errors/app-error';
import { ERROR_CODES } from '../../errors/error-codes';

export const USER_SORT_FIELDS = [
  'first_name',
  'last_name',
  'age',
  'nationality',
] as const;

export type UserSortField = (typeof USER_SORT_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

export interface NormalizedUserQuery {
  q: string;
  nationalities: string[];
  hobbies: string[];
  sort: UserSortField;
  direction: SortDirection;
  page: number;
  pageSize: number;
}

export class InvalidUserQueryError extends AppError {
  constructor(readonly fields: string[]) {
    super(
      400,
      ERROR_CODES.invalidQuery,
      'The query parameters are invalid.',
      fields,
    );
    this.name = 'InvalidUserQueryError';
  }
}

export function parseUserQuery(
  input: Record<string, unknown>,
): NormalizedUserQuery {
  const q = parseText(input.q, 'q', 100, '');
  const nationalities = parseRepeated(input.nationality, 'nationality');
  const hobbies = parseRepeated(input.hobby, 'hobby');
  const sort = parseEnum(input.sort, 'sort', USER_SORT_FIELDS, 'first_name');
  const direction = parseEnum(
    input.direction,
    'direction',
    ['asc', 'desc'] as const,
    'asc',
  );
  const page = parseInteger(input.page, 'page', 1, Number.MAX_SAFE_INTEGER, 1);
  const pageSize = parseInteger(input.pageSize, 'pageSize', 1, 100, 40);

  return {
    q,
    nationalities,
    hobbies,
    sort,
    direction,
    page,
    pageSize,
  };
}

function parseText(
  value: unknown,
  field: string,
  maximumLength: number,
  fallback: string,
): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') throw invalid(field);

  const normalized = value.trim();
  if (normalized.length > maximumLength) throw invalid(field);
  return normalized;
}

function parseRepeated(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  const values = Array.isArray(value) ? value : [value];
  const unique = new Map<string, string>();

  for (const rawValue of values) {
    if (typeof rawValue !== 'string') throw invalid(field);
    const normalized = rawValue.trim();
    if (normalized.length === 0 || normalized.length > 80) {
      throw invalid(field);
    }
    const key = normalized.toLocaleLowerCase('en-US');
    if (!unique.has(key)) unique.set(key, normalized);
  }

  if (unique.size > 50) throw invalid(field);

  return [...unique.values()].sort((left, right) =>
    left.localeCompare(right, 'en-US', { sensitivity: 'base' }),
  );
}

function parseEnum<const T extends readonly string[]>(
  value: unknown,
  field: string,
  choices: T,
  fallback: T[number],
): T[number] {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !choices.includes(value)) {
    throw invalid(field);
  }
  return value;
}

function parseInteger(
  value: unknown,
  field: string,
  minimum: number,
  maximum: number,
  fallback: number,
): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw invalid(field);

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw invalid(field);
  }
  return parsed;
}

function invalid(field: string): InvalidUserQueryError {
  return new InvalidUserQueryError([field]);
}
