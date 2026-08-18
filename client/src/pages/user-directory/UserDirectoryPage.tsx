import { DirectoryStateView } from '../../features/directory/components/DirectoryStateView';
import { UserCard } from '../../features/directory/components/UserCard';
import { useDirectoryQuery } from '../../features/directory/hooks/useDirectoryQuery';

export function UserDirectoryPage() {
  const directory = useDirectoryQuery();

  return (
    <main className="page-shell" id="main-content">
      <header className="page-header">
        <p className="eyebrow">People</p>
        <h1>User Directory</h1>
        <p>Meet the people in our community.</p>
      </header>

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
