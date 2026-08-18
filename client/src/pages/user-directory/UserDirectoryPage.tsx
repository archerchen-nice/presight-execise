import { useEffect, useRef } from 'react';

import { DirectorySearch } from '../../features/directory/components/DirectorySearch';
import { DirectoryStateView } from '../../features/directory/components/DirectoryStateView';
import { FilterSidebar } from '../../features/directory/components/FilterSidebar';
import { SelectedFilters } from '../../features/directory/components/SelectedFilters';
import { SortControls } from '../../features/directory/components/SortControls';
import { UserVirtualList } from '../../features/directory/components/UserVirtualList';
import { useDirectoryActions } from '../../features/directory/hooks/useDirectoryActions';
import { useDirectoryQuery } from '../../features/directory/hooks/useDirectoryQuery';

export function UserDirectoryPage() {
  const actions = useDirectoryActions();
  const directory = useDirectoryQuery(actions.query);
  const queryFingerprint = JSON.stringify(actions.query);
  const previousQuery = useRef(queryFingerprint);

  useEffect(() => {
    if (previousQuery.current === queryFingerprint) return;
    previousQuery.current = queryFingerprint;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [queryFingerprint]);

  return (
    <main className="page-shell" id="main-content">
      <header className="page-header">
        <p className="eyebrow">People</p>
        <h1>User Directory</h1>
        <p>Meet the people in our community.</p>
      </header>

      <section className="directory-toolbar" aria-label="Directory controls">
        <DirectorySearch
          value={actions.searchDraft}
          onChange={actions.setSearchDraft}
          onClear={actions.clearSearch}
        />
        <SortControls
          sort={actions.query.sort}
          direction={actions.query.direction}
          onSortChange={actions.setSort}
          onDirectionChange={actions.setDirection}
        />
      </section>

      <SelectedFilters
        query={actions.query}
        onRemoveNationality={actions.removeNationality}
        onRemoveHobby={actions.removeHobby}
        onClearAll={actions.clearAllConditions}
      />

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
        <div className="directory-layout">
          <FilterSidebar
            facets={directory.data.facets}
            selectedNationalities={actions.query.nationalities}
            selectedHobbies={actions.query.hobbies}
            onToggleNationality={actions.toggleNationality}
            onToggleHobby={actions.toggleHobby}
          />
          <div className="directory-results">
            {directory.data.users.length === 0 ? (
              <DirectoryStateView state="empty" />
            ) : (
              <UserVirtualList
                key={queryFingerprint}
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
