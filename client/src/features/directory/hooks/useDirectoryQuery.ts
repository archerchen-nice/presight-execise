import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import { ApiError } from '../../../shared/api-error';
import { getUsers } from '../api/getUsers';
import type {
  DirectoryQuery,
  DirectoryUser,
  UserDirectoryResponse,
} from '../api/types';

export function directoryQueryKey(query: DirectoryQuery) {
  return [
    'directory',
    'users',
    query.q,
    query.nationalities,
    query.hobbies,
    query.sort,
    query.direction,
  ] as const;
}

export function flattenDirectoryPages(pages: UserDirectoryResponse[]) {
  const users: DirectoryUser[] = [];
  const userIds = new Set<number>();

  for (const page of pages) {
    for (const user of page.users) {
      if (userIds.has(user.id)) {
        throw new ApiError(
          'The server returned duplicate user IDs.',
          undefined,
          'INVALID_RESPONSE',
        );
      }
      userIds.add(user.id);
      users.push(user);
    }
  }

  const latest = pages.at(-1);
  if (!latest) {
    throw new ApiError(
      'The server returned an invalid response.',
      undefined,
      'INVALID_RESPONSE',
    );
  }

  return {
    users,
    facets: latest.facets,
    pagination: latest.pagination,
    query: latest.query,
  };
}

export function useDirectoryQuery(query: DirectoryQuery) {
  const queryClient = useQueryClient();
  const queryFingerprint = JSON.stringify(query);
  const stableQuery = useMemo(
    () => JSON.parse(queryFingerprint) as DirectoryQuery,
    [queryFingerprint],
  );
  const queryKey = useMemo(() => directoryQueryKey(stableQuery), [stableQuery]);
  const previousQuery = useRef<{
    fingerprint: string;
    key: ReturnType<typeof directoryQueryKey>;
  } | null>(null);
  const result = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) =>
      getUsers(stableQuery, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage
        ? lastPage.pagination.page + 1
        : undefined,
    select: (data) => flattenDirectoryPages(data.pages),
  });

  useEffect(() => {
    const previous = previousQuery.current;
    if (previous && previous.fingerprint !== queryFingerprint) {
      void queryClient.cancelQueries({ queryKey: previous.key, exact: true });
      queryClient.removeQueries({ queryKey: previous.key, exact: true });
    }
    previousQuery.current = { fingerprint: queryFingerprint, key: queryKey };
  }, [queryClient, queryFingerprint, queryKey]);

  return result;
}
