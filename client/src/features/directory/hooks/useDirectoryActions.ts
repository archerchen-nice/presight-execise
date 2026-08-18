import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import type { DirectoryQuery } from '../api/types';
import {
  parseDirectoryQuery,
  serializeDirectoryQuery,
} from '../query-state/directoryQueryState';
import { useDebouncedSearch } from './useDebouncedSearch';

export function useDirectoryActions() {
  const location = useLocation();
  const navigate = useNavigate();
  const parsed = useMemo(
    () => parseDirectoryQuery(new URLSearchParams(location.search)),
    [location.search],
  );
  const { query } = parsed;
  const [searchDraft, setSearchDraft] = useState(query.q);

  useEffect(() => {
    if (parsed.isCanonical) return;
    void navigate(
      {
        pathname: location.pathname,
        search: toLocationSearch(parsed.canonicalSearch),
        hash: location.hash,
      },
      { replace: true },
    );
  }, [
    location.hash,
    location.pathname,
    navigate,
    parsed.canonicalSearch,
    parsed.isCanonical,
  ]);

  useEffect(() => setSearchDraft(query.q), [query.q]);

  const navigateWithQuery = useCallback(
    (nextQuery: DirectoryQuery, replace: boolean) => {
      const search = serializeDirectoryQuery(nextQuery);
      if (search === parsed.canonicalSearch) return;
      void navigate(
        {
          pathname: location.pathname,
          search: toLocationSearch(search),
          hash: location.hash,
        },
        { replace },
      );
    },
    [location.hash, location.pathname, navigate, parsed.canonicalSearch],
  );

  const commitSearch = useCallback(
    (q: string) => navigateWithQuery({ ...query, q }, true),
    [navigateWithQuery, query],
  );
  useDebouncedSearch(searchDraft, query.q, commitSearch);

  const clearSearch = useCallback(() => {
    setSearchDraft('');
    navigateWithQuery({ ...query, q: '' }, true);
  }, [navigateWithQuery, query]);

  const setSort = useCallback(
    (sort: DirectoryQuery['sort']) =>
      navigateWithQuery({ ...query, sort }, false),
    [navigateWithQuery, query],
  );

  const setDirection = useCallback(
    (direction: DirectoryQuery['direction']) =>
      navigateWithQuery({ ...query, direction }, false),
    [navigateWithQuery, query],
  );

  return {
    query,
    searchDraft,
    setSearchDraft,
    clearSearch,
    setSort,
    setDirection,
  };
}

function toLocationSearch(search: string) {
  return search ? `?${search}` : '';
}
