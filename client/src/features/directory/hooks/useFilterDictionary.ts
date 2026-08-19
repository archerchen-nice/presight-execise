import { useQuery } from '@tanstack/react-query';

import { getFilterDictionary } from '../api/getFilterDictionary';

export function useFilterDictionary() {
  return useQuery({
    queryKey: ['dictionary', 'filter'],
    queryFn: ({ signal }) => getFilterDictionary(signal),
    staleTime: Infinity,
  });
}
