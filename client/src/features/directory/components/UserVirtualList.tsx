import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { DirectoryUser } from '../api/types';
import { NextPageState } from './NextPageState';
import { UserCard } from './UserCard';

const ESTIMATED_ROW_SIZE = 220;
const LOAD_AHEAD_ROWS = 6;

interface UserVirtualListProps {
  users: DirectoryUser[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  nextPageError: Error | null;
  onLoadNext: () => void;
  onRetryNext: () => void;
  onOpenUser?: (user: DirectoryUser, trigger: HTMLButtonElement) => void;
}

export function UserVirtualList({
  users,
  hasNextPage,
  isFetchingNextPage,
  nextPageError,
  onLoadNext,
  onRetryNext,
  onOpenUser = () => undefined,
}: UserVirtualListProps) {
  const [listElement, setListElement] = useState<HTMLElement | null>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const requestedAtLength = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!listElement) return;

    const measureScrollMargin = () => {
      const nextMargin =
        listElement.getBoundingClientRect().top + window.scrollY;
      setScrollMargin((currentMargin) =>
        currentMargin === nextMargin ? currentMargin : nextMargin,
      );
    };

    measureScrollMargin();
    window.addEventListener('resize', measureScrollMargin);
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measureScrollMargin);
    resizeObserver?.observe(listElement.closest('.page-shell') ?? listElement);

    return () => {
      window.removeEventListener('resize', measureScrollMargin);
      resizeObserver?.disconnect();
    };
  }, [listElement]);

  const virtualizer = useWindowVirtualizer({
    count: users.length,
    estimateSize: () => ESTIMATED_ROW_SIZE,
    getItemKey: (index) => users[index]!.id,
    overscan: 6,
    scrollMargin,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastVirtualIndex = virtualItems.at(-1)?.index ?? -1;

  useEffect(() => {
    const isNearEnd = lastVirtualIndex >= users.length - LOAD_AHEAD_ROWS;
    if (
      !isNearEnd ||
      !hasNextPage ||
      isFetchingNextPage ||
      nextPageError ||
      requestedAtLength.current === users.length
    ) {
      return;
    }

    requestedAtLength.current = users.length;
    onLoadNext();
  }, [
    hasNextPage,
    isFetchingNextPage,
    lastVirtualIndex,
    nextPageError,
    onLoadNext,
    users.length,
  ]);

  return (
    <>
      <section
        ref={setListElement}
        className="user-virtual-list"
        aria-label="Directory users"
        data-testid="user-directory"
        data-loaded-count={users.length}
        role="list"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualItems.map((virtualItem) => {
          const user = users[virtualItem.index];
          if (!user) return null;

          return (
            <div
              key={user.id}
              ref={virtualizer.measureElement}
              className="user-virtual-list__row"
              data-index={virtualItem.index}
              role="listitem"
              style={{
                transform: `translateY(${virtualItem.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <UserCard user={user} onOpen={onOpenUser} />
            </div>
          );
        })}
      </section>
      <NextPageState
        hasNextPage={hasNextPage}
        isFetching={isFetchingNextPage}
        error={nextPageError}
        onRetry={onRetryNext}
      />
    </>
  );
}
