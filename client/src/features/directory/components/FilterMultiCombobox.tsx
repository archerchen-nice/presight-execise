import { useEffect, useId, useMemo, useRef, useState } from 'react';

import type { FacetValue } from '../api/types';

interface FilterMultiComboboxProps {
  label: string;
  dictionary: readonly string[];
  facets: readonly FacetValue[];
  selected: readonly string[];
  onToggle: (value: string) => void;
}

interface DisplayOption {
  value: string;
  count?: number;
}

export function FilterMultiCombobox({
  label,
  dictionary,
  facets,
  selected,
  onToggle,
}: FilterMultiComboboxProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const options = useMemo(
    () => buildOptions(input, dictionary, facets),
    [dictionary, facets, input],
  );
  const selectedKeys = useMemo(
    () => new Set(selected.map(canonicalKey)),
    [selected],
  );
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    setActiveIndex(-1);
  }, [options]);

  const moveActive = (direction: 1 | -1) => {
    setOpen(true);
    setActiveIndex((current) => {
      if (options.length === 0) return -1;
      if (current < 0) return direction === 1 ? 0 : options.length - 1;
      return (current + direction + options.length) % options.length;
    });
  };

  return (
    <div
      className="filter-combobox"
      ref={root}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <label htmlFor={`${id}-input`}>{label}</label>
      <input
        id={`${id}-input`}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-activedescendant={
          open && options[activeIndex]
            ? `${id}-option-${activeIndex}`
            : undefined
        }
        autoComplete="off"
        placeholder={`Filter ${label.toLocaleLowerCase('en-US')}`}
        value={input}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setInput(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveActive(1);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveActive(-1);
          } else if (event.key === 'Enter' && open && activeIndex >= 0) {
            event.preventDefault();
            const option = options[activeIndex];
            if (option) onToggle(option.value);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
            setActiveIndex(-1);
          }
        }}
      />
      {open ? (
        <ul
          id={listboxId}
          className="filter-combobox__listbox"
          role="listbox"
          aria-label={label}
          aria-multiselectable="true"
        >
          {options.length === 0 ? (
            <li className="filter-combobox__empty">No matching options</li>
          ) : (
            options.map(({ value, count }, index) => {
              const isSelected = selectedKeys.has(canonicalKey(value));
              const accessibleName =
                count === undefined ? value : `${value} ${count}`;
              return (
                <li key={canonicalKey(value)}>
                  <button
                    id={`${id}-option-${index}`}
                    className="filter-combobox__option"
                    type="button"
                    role="option"
                    aria-label={accessibleName}
                    aria-selected={isSelected}
                    tabIndex={-1}
                    data-active={index === activeIndex ? 'true' : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onToggle(value)}
                  >
                    <span className="filter-combobox__check" aria-hidden="true">
                      {isSelected ? '✓' : ''}
                    </span>
                    <span>{value}</span>
                    {count === undefined ? null : (
                      <span className="facet-count">{count}</span>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}

function buildOptions(
  input: string,
  dictionary: readonly string[],
  facets: readonly FacetValue[],
): DisplayOption[] {
  const query = canonicalKey(input.trim());
  if (query === '') return facets.slice(0, 20);

  const counts = new Map(
    facets.map(({ value, count }) => [canonicalKey(value), count]),
  );
  return dictionary
    .filter((value) => canonicalKey(value).includes(query))
    .map((value) => ({ value, count: counts.get(canonicalKey(value)) }));
}

function canonicalKey(value: string) {
  return value.toLocaleLowerCase('en-US');
}
