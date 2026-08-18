import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NextPageState } from './NextPageState';

describe('NextPageState', () => {
  it('renders a 44px retry target for a later-page error', () => {
    const onRetry = vi.fn();
    render(
      <NextPageState
        hasNextPage
        isFetching={false}
        error={new Error('Unable to load page 3')}
        onRetry={onRetry}
      />,
    );

    const retry = screen.getByRole('button', {
      name: 'Retry loading more users',
    });
    expect(retry).toHaveStyle({ minHeight: '44px' });
    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
