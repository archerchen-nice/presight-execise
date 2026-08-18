import { AsyncStatus } from '../../../shared/AsyncStatus';

interface DirectoryStateViewProps {
  state: 'loading' | 'empty' | 'error';
  message?: string;
  onRetry?: () => void;
}

export function DirectoryStateView({
  state,
  message,
  onRetry,
}: DirectoryStateViewProps) {
  if (state === 'loading') {
    return <AsyncStatus kind="loading" title="Loading users" />;
  }

  if (state === 'empty') {
    return (
      <AsyncStatus
        kind="empty"
        title="No users found"
        message="There are no people to show yet."
      />
    );
  }

  return (
    <AsyncStatus
      kind="error"
      title="We couldn't load the directory"
      message={message ?? 'Unable to load the user directory.'}
      action={
        onRetry ? (
          <button className="button" type="button" onClick={onRetry}>
            Retry
          </button>
        ) : null
      }
    />
  );
}
