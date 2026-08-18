import type Database from 'better-sqlite3';

import type { NormalizedUserQuery } from './user-query.validation';
import {
  findUserFacets,
  findUserHobbies,
  findUserPage,
  type UserFacets,
  type UserPage,
} from './user.repository';

export interface UserRepository {
  findPage: (
    database: Database.Database,
    query: NormalizedUserQuery,
  ) => UserPage;
  findHobbies: (
    database: Database.Database,
    userIds: number[],
  ) => Map<number, string[]>;
  findFacets: (
    database: Database.Database,
    query: NormalizedUserQuery,
  ) => UserFacets;
}

const defaultRepository: UserRepository = {
  findPage: findUserPage,
  findHobbies: findUserHobbies,
  findFacets: findUserFacets,
};

export function getUserDirectory(
  database: Database.Database,
  query: NormalizedUserQuery,
  repository: UserRepository = defaultRepository,
) {
  const wasQueryOnly = database.pragma('query_only', { simple: true }) === 1;
  if (!wasQueryOnly) database.pragma('query_only = ON');
  try {
    return database.transaction(() => {
      const page = repository.findPage(database, query);
      const hobbiesByUser = repository.findHobbies(
        database,
        page.users.map(({ id }) => id),
      );
      const facets = repository.findFacets(database, query);
      const totalPages =
        page.total === 0 ? 0 : Math.ceil(page.total / query.pageSize);

      return {
        users: page.users.map((user) => ({
          ...user,
          hobbies: hobbiesByUser.get(user.id) ?? [],
        })),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: page.total,
          totalPages,
          hasNextPage: query.page < totalPages,
        },
        query: {
          q: query.q,
          nationalities: [...query.nationalities],
          hobbies: [...query.hobbies],
          sort: query.sort,
          direction: query.direction,
        },
        facets,
      };
    })();
  } finally {
    if (!wasQueryOnly) database.pragma('query_only = OFF');
  }
}
