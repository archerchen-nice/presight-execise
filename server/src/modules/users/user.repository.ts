import type Database from 'better-sqlite3';

import type { NormalizedUserQuery } from './user-query.validation';

export interface UserRecord {
  id: number;
  avatar: string;
  firstName: string;
  lastName: string;
  age: number;
  nationality: string;
}

export interface UserPage {
  users: UserRecord[];
  total: number;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface UserFacets {
  nationalities: FacetValue[];
  hobbies: FacetValue[];
}

interface CountRow {
  count: number;
}

interface HobbyRow {
  userId: number;
  name: string;
}

const sortExpressions: Record<NormalizedUserQuery['sort'], string> = {
  first_name: 'u.first_name COLLATE NOCASE',
  last_name: 'u.last_name COLLATE NOCASE',
  age: 'u.age',
  nationality: 'n.name COLLATE NOCASE',
};

export function findUserPage(
  database: Database.Database,
  query: NormalizedUserQuery,
): UserPage {
  const filter = buildFilter(query);
  const total = (
    database
      .prepare(
        `SELECT COUNT(*) AS count
         FROM users u
         JOIN nationalities n ON n.id = u.nationality_id
         ${filter.where}`,
      )
      .get(...filter.parameters) as CountRow
  ).count;
  const offset = (BigInt(query.page) - 1n) * BigInt(query.pageSize);
  if (offset > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { users: [], total };
  }

  const direction = query.direction === 'asc' ? 'ASC' : 'DESC';
  const users = database
    .prepare(
      `SELECT u.id,
              u.avatar_url AS avatar,
              u.first_name AS firstName,
              u.last_name AS lastName,
              u.age,
              n.name AS nationality
       FROM users u
       JOIN nationalities n ON n.id = u.nationality_id
       ${filter.where}
       ORDER BY ${sortExpressions[query.sort]} ${direction}, u.id ${direction}
       LIMIT ? OFFSET ?`,
    )
    .all(...filter.parameters, query.pageSize, Number(offset)) as UserRecord[];

  return { users, total };
}

export function findUserFacets(
  database: Database.Database,
  query: NormalizedUserQuery,
): UserFacets {
  const filter = buildFilter(query);
  const filteredUsers = `
    WITH filtered_users AS (
      SELECT u.id
      FROM users u
      JOIN nationalities n ON n.id = u.nationality_id
      ${filter.where}
    )`;
  const nationalities = database
    .prepare(
      `${filteredUsers}
       SELECT n.name AS value, COUNT(fu.id) AS count
       FROM filtered_users fu
       JOIN users u ON u.id = fu.id
       JOIN nationalities n ON n.id = u.nationality_id
       GROUP BY n.id, n.name
       ORDER BY count DESC, n.name COLLATE NOCASE ASC
       LIMIT 20`,
    )
    .all(...filter.parameters) as FacetValue[];
  const hobbies = database
    .prepare(
      `${filteredUsers}
       SELECT h.name AS value, COUNT(DISTINCT fu.id) AS count
       FROM filtered_users fu
       JOIN user_hobbies uh ON uh.user_id = fu.id
       JOIN hobbies h ON h.id = uh.hobby_id
       GROUP BY h.id, h.name
       ORDER BY count DESC, h.name COLLATE NOCASE ASC
       LIMIT 20`,
    )
    .all(...filter.parameters) as FacetValue[];

  return { nationalities, hobbies };
}

export function findUserHobbies(
  database: Database.Database,
  userIds: number[],
): Map<number, string[]> {
  const result = new Map(userIds.map((id) => [id, [] as string[]]));
  if (userIds.length === 0) return result;

  const placeholders = userIds.map(() => '?').join(', ');
  const rows = database
    .prepare(
      `SELECT uh.user_id AS userId, h.name
       FROM user_hobbies uh
       JOIN hobbies h ON h.id = uh.hobby_id
       WHERE uh.user_id IN (${placeholders})
       ORDER BY h.name COLLATE NOCASE ASC`,
    )
    .all(...userIds) as HobbyRow[];

  for (const row of rows) result.get(row.userId)?.push(row.name);
  return result;
}

function buildFilter(query: NormalizedUserQuery): {
  where: string;
  parameters: Array<string | number>;
} {
  const predicates: string[] = [];
  const parameters: Array<string | number> = [];

  if (query.q !== '') {
    predicates.push(
      `(u.first_name LIKE ? ESCAPE '\\' COLLATE NOCASE OR u.last_name LIKE ? ESCAPE '\\' COLLATE NOCASE)`,
    );
    const pattern = `%${escapeLike(query.q)}%`;
    parameters.push(pattern, pattern);
  }

  if (query.nationalities.length > 0) {
    predicates.push(
      `n.name COLLATE NOCASE IN (${placeholders(query.nationalities.length)})`,
    );
    parameters.push(...query.nationalities);
  }

  if (query.hobbies.length > 0) {
    predicates.push(
      `(SELECT COUNT(DISTINCT h.id)
        FROM user_hobbies uh
        JOIN hobbies h ON h.id = uh.hobby_id
        WHERE uh.user_id = u.id
          AND h.name COLLATE NOCASE IN (${placeholders(query.hobbies.length)})) = ?`,
    );
    parameters.push(...query.hobbies, query.hobbies.length);
  }

  return {
    where: predicates.length === 0 ? '' : `WHERE ${predicates.join(' AND ')}`,
    parameters,
  };
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
