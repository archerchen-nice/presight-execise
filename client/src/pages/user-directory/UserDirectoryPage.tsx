import { useEffect, useRef } from 'react';

import { DirectoryPaginationSummary } from '../../features/directory/components/DirectoryPaginationSummary';
import { DirectorySearch } from '../../features/directory/components/DirectorySearch';
import { DirectoryStateView } from '../../features/directory/components/DirectoryStateView';
import { FacetSummarySidebar } from '../../features/directory/components/FacetSummarySidebar';
import { FilterMultiCombobox } from '../../features/directory/components/FilterMultiCombobox';
import { SelectedFilters } from '../../features/directory/components/SelectedFilters';
import { SortControls } from '../../features/directory/components/SortControls';
import { UserVirtualList } from '../../features/directory/components/UserVirtualList';
import { useDirectoryActions } from '../../features/directory/hooks/useDirectoryActions';
import { useDirectoryQuery } from '../../features/directory/hooks/useDirectoryQuery';
import { useFilterDictionary } from '../../features/directory/hooks/useFilterDictionary';
import { serializeDirectoryQuery } from '../../features/directory/query-state/directoryQueryState';

export function UserDirectoryPage() {
  const actions = useDirectoryActions();
  const directory = useDirectoryQuery(actions.query);
  const filterDictionary = useFilterDictionary();
  const queryIdentity = serializeDirectoryQuery(actions.query);
  const previousQuery = useRef(queryIdentity);

  useEffect(() => {
    if (previousQuery.current === queryIdentity) return;
    previousQuery.current = queryIdentity;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [queryIdentity]);

  return (
    <main className="page-shell" id="main-content">
      <header className="page-header">
        <p className="eyebrow">People</p>
        <h1>User Directory</h1>
        <p>Meet the people in our community.</p>
      </header>

      <section className="directory-toolbar" aria-label="Directory controls">
        <div className="directory-toolbar__search-row">
          <DirectorySearch
            value={actions.searchDraft}
            onChange={actions.setSearchDraft}
            onClear={actions.clearSearch}
          />
        </div>
        <div className="directory-toolbar__filter-row">
          <FilterMultiCombobox
            label="Nationalities"
            dictionary={filterDictionary.data?.nationalities ?? []}
            facets={directory.data?.facets.nationalities ?? []}
            selected={actions.query.nationalities}
            onToggle={actions.toggleNationality}
          />
          <FilterMultiCombobox
            label="Hobbies"
            dictionary={filterDictionary.data?.hobbies ?? []}
            facets={directory.data?.facets.hobbies ?? []}
            selected={actions.query.hobbies}
            onToggle={actions.toggleHobby}
          />
          <SortControls
            sort={actions.query.sort}
            direction={actions.query.direction}
            onSortChange={actions.setSort}
            onDirectionChange={actions.setDirection}
          />
        </div>
        {filterDictionary.isError ? (
          <div
            className="filter-dictionary-error"
            role="alert"
            aria-label="Filter options unavailable"
          >
            <span>Filter options unavailable.</span>
            <button
              className="control-button"
              type="button"
              onClick={() => void filterDictionary.refetch()}
            >
              Retry filter options
            </button>
          </div>
        ) : null}
        <SelectedFilters
          query={actions.query}
          onRemoveNationality={actions.removeNationality}
          onRemoveHobby={actions.removeHobby}
          onClearAll={actions.clearAllConditions}
        />
      </section>

      {directory.isPending ? (
        <DirectoryStateView state="loading" />
      ) : directory.isError && !directory.data ? (
        <DirectoryStateView
          state="error"
          message={
            directory.error instanceof Error
              ? directory.error.message
              : undefined
          }
          onRetry={() => void directory.refetch()}
        />
      ) : (
        <div className="directory-content-layout">
          <FacetSummarySidebar facets={directory.data.facets} />
          <div className="directory-results">
            <DirectoryPaginationSummary
              loadedUsers={directory.data.users.length}
              pagination={directory.data.pagination}
            />
            {directory.data.users.length === 0 ? (
              <DirectoryStateView state="empty" />
            ) : (
              <UserVirtualList
                key={queryIdentity}
                users={directory.data.users}
                hasNextPage={directory.hasNextPage}
                isFetchingNextPage={directory.isFetchingNextPage}
                nextPageError={
                  directory.isFetchNextPageError
                    ? directory.error instanceof Error
                      ? directory.error
                      : new Error('Unable to load more users.')
                    : null
                }
                onLoadNext={() => void directory.fetchNextPage()}
                onRetryNext={() => void directory.fetchNextPage()}
              />
            )}
          </div>
        </div>
      )}
    </main>
  );
}
