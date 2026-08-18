import { useEffect } from 'react';

export function useDebouncedSearch(
  draft: string,
  committedValue: string,
  onCommit: (value: string) => void,
  delay = 300,
) {
  useEffect(() => {
    if (draft === committedValue) return;

    const timeout = window.setTimeout(() => onCommit(draft), delay);
    return () => window.clearTimeout(timeout);
  }, [committedValue, delay, draft, onCommit]);
}
