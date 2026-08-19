import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DirectoryPaginationSummary } from './DirectoryPaginationSummary';

describe('DirectoryPaginationSummary', () => {
  it('shows loaded users, current loaded page, and total pages', () => {
    render(
      <DirectoryPaginationSummary
        loadedUsers={80}
        pagination={{
          page: 2,
          pageSize: 40,
          total: 240,
          totalPages: 6,
          hasNextPage: true,
        }}
      />,
    );

    expect(screen.getByText('80 of 240 users')).toBeVisible();
    expect(screen.getByText('Page 2 of 6')).toBeVisible();
  });

  it('shows zero pages for an empty result', () => {
    render(
      <DirectoryPaginationSummary
        loadedUsers={0}
        pagination={{
          page: 1,
          pageSize: 40,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
        }}
      />,
    );

    expect(screen.getByText('0 users')).toBeVisible();
    expect(screen.getByText('Page 1 of 0')).toBeVisible();
  });
});
