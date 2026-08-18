import { useQuery } from '@tanstack/react-query';

import { getUsers } from '../api/getUsers';

export const directoryQueryKey = ['directory', 'users', { page: 1 }] as const;

export function useDirectoryQuery() {
  return useQuery({
    queryKey: directoryQueryKey,
    queryFn: () => getUsers(),
  });
}
