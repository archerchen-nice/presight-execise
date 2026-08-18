import { useEffect, useRef, useState } from 'react';

import type { UserDirectoryResponse } from '../api/types';
import { FilterSidebar } from './FilterSidebar';

interface MobileFilterDrawerProps {
  facets: UserDirectoryResponse['facets'];
  selectedNationalities: readonly string[];
  selectedHobbies: readonly string[];
  onToggleNationality: (value: string) => void;
  onToggleHobby: (value: string) => void;
}

export function MobileFilterDrawer(props: MobileFilterDrawerProps) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const closeAtDesktopBreakpoint = () => {
      if (window.innerWidth < 768) return;
      setOpen(false);
      queueMicrotask(() => triggerRef.current?.focus());
    };

    window.addEventListener('resize', closeAtDesktopBreakpoint);
    return () => window.removeEventListener('resize', closeAtDesktopBreakpoint);
  }, [open]);

  const close = () => {
    setOpen(false);
    queueMicrotask(() => triggerRef.current?.focus());
  };

  const toggleNationality = (value: string) => {
    close();
    props.onToggleNationality(value);
  };

  const toggleHobby = (value: string) => {
    close();
    props.onToggleHobby(value);
  };

  return (
    <div className="mobile-filter-controls">
      <button
        ref={triggerRef}
        className="control-button mobile-filter-trigger"
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Filters
      </button>
      {open ? (
        <dialog
          ref={dialogRef}
          className="filter-drawer"
          aria-label="Filter users"
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="filter-drawer__panel">
            <div className="filter-drawer__header">
              <h2>Filter users</h2>
              <button
                ref={closeRef}
                className="control-button"
                type="button"
                aria-label="Close filters"
                onClick={close}
              >
                Close
              </button>
            </div>
            <FilterSidebar
              {...props}
              onToggleNationality={toggleNationality}
              onToggleHobby={toggleHobby}
              showHeading={false}
            />
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
