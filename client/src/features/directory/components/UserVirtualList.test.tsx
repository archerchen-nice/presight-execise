import { fireEvent, render, screen } from '@testing-library/react';
import type { VirtualItem } from '@tanstack/react-virtual';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DirectoryUser } from '../api/types';
import { UserVirtualList } from './UserVirtualList';

const virtualState = vi.hoisted(() => ({
  items: [] as VirtualItem[],
  measureElement: vi.fn(),
  options: undefined as unknown,
}));

vi.mock('@tanstack/react-virtual', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@tanstack/react-virtual')>();
  return {
    ...original,
    useWindowVirtualizer: (options: unknown) => {
      virtualState.options = options;
      return {
        options,
        getVirtualItems: () =>
          virtualState.items.map((virtualItem) => ({
            ...virtualItem,
            start:
              virtualItem.start +
              (options as { scrollMargin: number }).scrollMargin,
          })),
        getTotalSize: () => 22_000,
        measureElement: virtualState.measureElement,
      };
    },
  };
});

function makeUsers(count: number): DirectoryUser[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    avatar: `avatar-${index + 1}`,
    firstName: `User ${index + 1}`,
    lastName: 'Example',
    age: 30,
    nationality: 'Canadian',
    hobbies: ['Chess'],
  }));
}

function item(index: number): VirtualItem {
  return {
    key: index + 1,
    index,
    start: index * 220,
    end: (index + 1) * 220,
    size: 220,
    lane: 0,
  };
}

beforeEach(() => {
  virtualState.items = [item(0), item(1), item(2), item(3)];
  virtualState.measureElement.mockClear();
});

describe('UserVirtualList', () => {
  it('renders only virtual rows with list semantics and stable user keys', () => {
    render(
      <UserVirtualList
        users={makeUsers(100)}
        hasNextPage={false}
        isFetchingNextPage={false}
        nextPageError={null}
        onLoadNext={vi.fn()}
        onRetryNext={vi.fn()}
      />,
    );

    expect(screen.getByRole('list', { name: 'Directory users' })).toHaveStyle({
      height: '22000px',
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getAllByTestId(/^user-card-/)).toHaveLength(4);
    expect(screen.getByTestId('user-card-1').parentElement).toHaveStyle({
      transform: 'translateY(0px)',
    });
  });

  it('measures a non-zero window scroll margin after the list mounts', () => {
    const getBoundingClientRect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        top: 480,
        bottom: 22_480,
        left: 0,
        right: 800,
        width: 800,
        height: 22_000,
        x: 0,
        y: 480,
        toJSON: () => ({}),
      });

    render(
      <UserVirtualList
        users={makeUsers(100)}
        hasNextPage={false}
        isFetchingNextPage={false}
        nextPageError={null}
        onLoadNext={vi.fn()}
        onRetryNext={vi.fn()}
      />,
    );

    expect(virtualState.options).toMatchObject({ scrollMargin: 480 });
    expect(screen.getByTestId('user-card-1').parentElement).toHaveStyle({
      transform: 'translateY(0px)',
    });

    getBoundingClientRect.mockReturnValue({
      top: 620,
      bottom: 22_620,
      left: 0,
      right: 800,
      width: 800,
      height: 22_000,
      x: 0,
      y: 620,
      toJSON: () => ({}),
    });
    fireEvent(window, new Event('resize'));

    expect(virtualState.options).toMatchObject({ scrollMargin: 620 });
    expect(screen.getByTestId('user-card-1').parentElement).toHaveStyle({
      transform: 'translateY(0px)',
    });
  });

  it('loads once for a given loaded length when the last virtual item approaches the end', () => {
    virtualState.items = [item(94), item(95), item(96), item(97)];
    const onLoadNext = vi.fn();
    const props = {
      users: makeUsers(100),
      hasNextPage: true,
      isFetchingNextPage: false,
      nextPageError: null,
      onLoadNext,
      onRetryNext: vi.fn(),
    };
    const view = render(<UserVirtualList {...props} />);

    expect(onLoadNext).toHaveBeenCalledTimes(1);
    view.rerender(<UserVirtualList {...props} />);
    expect(onLoadNext).toHaveBeenCalledTimes(1);

    view.rerender(<UserVirtualList {...props} users={makeUsers(140)} />);
    virtualState.items = [item(137), item(138), item(139)];
    view.rerender(<UserVirtualList {...props} users={makeUsers(140)} />);
    expect(onLoadNext).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['already fetching', true, null],
    ['failed next page', false, new Error('failed')],
  ])(
    'does not auto-load while %s',
    (_case, isFetchingNextPage, nextPageError) => {
      virtualState.items = [item(98), item(99)];
      const onLoadNext = vi.fn();

      render(
        <UserVirtualList
          users={makeUsers(100)}
          hasNextPage
          isFetchingNextPage={isFetchingNextPage}
          nextPageError={nextPageError}
          onLoadNext={onLoadNext}
          onRetryNext={vi.fn()}
        />,
      );

      expect(onLoadNext).not.toHaveBeenCalled();
    },
  );

  it('never loads when there is no next page and shows the end state', () => {
    virtualState.items = [item(98), item(99)];
    const onLoadNext = vi.fn();

    render(
      <UserVirtualList
        users={makeUsers(100)}
        hasNextPage={false}
        isFetchingNextPage={false}
        nextPageError={null}
        onLoadNext={onLoadNext}
        onRetryNext={vi.fn()}
      />,
    );

    expect(onLoadNext).not.toHaveBeenCalled();
    expect(screen.getByText('You’ve reached the end.')).toBeVisible();
  });

  it('keeps cards during next-page loading and error, and retries only on click', () => {
    const onRetryNext = vi.fn();
    const props = {
      users: makeUsers(100),
      hasNextPage: true,
      isFetchingNextPage: true,
      nextPageError: null as Error | null,
      onLoadNext: vi.fn(),
      onRetryNext,
    };
    const view = render(<UserVirtualList {...props} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading more users');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    view.rerender(
      <UserVirtualList
        {...props}
        isFetchingNextPage={false}
        nextPageError={new Error('Next page failed')}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Next page failed');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(onRetryNext).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', { name: 'Retry loading more users' }),
    );
    expect(onRetryNext).toHaveBeenCalledTimes(1);
  });
});
