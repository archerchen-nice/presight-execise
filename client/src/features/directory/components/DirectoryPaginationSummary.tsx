import type { DirectoryPagination } from '../api/types';

interface DirectoryPaginationSummaryProps {
  loadedUsers: number;
  pagination: DirectoryPagination;
}

export function DirectoryPaginationSummary({
  loadedUsers,
  pagination,
}: DirectoryPaginationSummaryProps) {
  const loadedLabel =
    pagination.total === 0
      ? '0 users'
      : `${loadedUsers} of ${pagination.total} users`;

  return (
    <div className="directory-pagination-summary" aria-live="polite">
      <span>{loadedLabel}</span>
      <span>
        Page {pagination.page} of {pagination.totalPages}
      </span>
    </div>
  );
}
