import { useQuery } from '@tanstack/react-query';

import { getUsers } from '../api/getUsers';
import type { DirectoryQuery } from '../api/types';

export function directoryQueryKey(query: DirectoryQuery, page: number) {
  return [
    'directory',
    'users',
    page,
    query.q,
    query.nationalities,
    query.hobbies,
    query.sort,
    query.direction,
  ] as const;
}

export function useDirectoryQuery(query: DirectoryQuery) {
  const page = 1;
  return useQuery({
    queryKey: directoryQueryKey(query, page),
    queryFn: ({ signal }) => getUsers(query, page, signal),
  });
}
