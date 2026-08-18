import { useEffect, useRef } from 'react';

import { DirectorySearch } from '../../features/directory/components/DirectorySearch';
import { DirectoryStateView } from '../../features/directory/components/DirectoryStateView';
import { SortControls } from '../../features/directory/components/SortControls';
import { UserCard } from '../../features/directory/components/UserCard';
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

      {directory.isPending ? (
        <DirectoryStateView state="loading" />
      ) : directory.isError ? (
        <DirectoryStateView
          state="error"
          message={
            directory.error instanceof Error
              ? directory.error.message
              : undefined
          }
          onRetry={() => void directory.refetch()}
        />
      ) : directory.data.users.length === 0 ? (
        <DirectoryStateView state="empty" />
      ) : (
        <section
          className="user-grid"
          aria-label="Directory users"
          data-testid="user-directory"
        >
          {directory.data.users.map((user) => (
            <UserCard key={user.id} user={user} />
          ))}
        </section>
      )}
    </main>
  );
}
