interface NextPageStateProps {
  hasNextPage: boolean;
  isFetching: boolean;
  error: Error | null;
  onRetry: () => void;
}

export function NextPageState({
  hasNextPage,
  isFetching,
  error,
  onRetry,
}: NextPageStateProps) {
  if (isFetching) {
    return (
      <div className="next-page-state" role="status">
        Loading more users…
      </div>
    );
  }

  if (error) {
    return (
      <div className="next-page-state next-page-state--error" role="alert">
        <span>{error.message}</span>
        <button
          className="next-page-state__retry"
          type="button"
          onClick={onRetry}
          aria-label="Retry loading more users"
          style={{ minHeight: 44 }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!hasNextPage) {
    return <p className="next-page-state">You’ve reached the end.</p>;
  }

  return null;
}
