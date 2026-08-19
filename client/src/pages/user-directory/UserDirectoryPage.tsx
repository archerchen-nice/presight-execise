import { useEffect, useRef, useState } from 'react';

import { DirectorySearch } from '../../features/directory/components/DirectorySearch';
import { DirectoryStateView } from '../../features/directory/components/DirectoryStateView';
import { FilterSidebar } from '../../features/directory/components/FilterSidebar';
import { MobileFilterDrawer } from '../../features/directory/components/MobileFilterDrawer';
import { SelectedFilters } from '../../features/directory/components/SelectedFilters';
import { SortControls } from '../../features/directory/components/SortControls';
import { UserVirtualList } from '../../features/directory/components/UserVirtualList';
import { useDirectoryActions } from '../../features/directory/hooks/useDirectoryActions';
import { useDirectoryQuery } from '../../features/directory/hooks/useDirectoryQuery';
import { serializeDirectoryQuery } from '../../features/directory/query-state/directoryQueryState';
import type { DirectoryUser } from '../../features/directory/api/types';
import { UserDetailDialog } from '../../features/user-detail/UserDetailDialog';

export function UserDirectoryPage() {
  const actions = useDirectoryActions();
  const directory = useDirectoryQuery(actions.query);
  const queryIdentity = serializeDirectoryQuery(actions.query);
  const previousQuery = useRef(queryIdentity);
  const [selectedUser, setSelectedUser] = useState<DirectoryUser | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);

  const closeDetails = () => {
    setSelectedUser(null);
    queueMicrotask(() => detailTrigger.current?.focus());
  };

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

      <MobileFilterDrawer
        facets={directory.data?.facets ?? { nationalities: [], hobbies: [] }}
        selectedNationalities={actions.query.nationalities}
        selectedHobbies={actions.query.hobbies}
        onToggleNationality={actions.toggleNationality}
        onToggleHobby={actions.toggleHobby}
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
                onOpenUser={(user, trigger) => {
                  detailTrigger.current = trigger;
                  setSelectedUser(user);
                }}
              />
            )}
          </div>
        </div>
      )}
      {selectedUser ? (
        <UserDetailDialog user={selectedUser} open onClose={closeDetails} />
      ) : null}
    </main>
  );
}
