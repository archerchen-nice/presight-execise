import type { DirectoryQuery } from '../api/types';

interface SortControlsProps {
  sort: DirectoryQuery['sort'];
  direction: DirectoryQuery['direction'];
  onSortChange: (sort: DirectoryQuery['sort']) => void;
  onDirectionChange: (direction: DirectoryQuery['direction']) => void;
}

export function SortControls({
  sort,
  direction,
  onSortChange,
  onDirectionChange,
}: SortControlsProps) {
  return (
    <div className="sort-controls">
      <label>
        <span>Sort by</span>
        <select
          value={sort}
          onChange={(event) =>
            onSortChange(event.target.value as DirectoryQuery['sort'])
          }
        >
          <option value="first_name">First name</option>
          <option value="last_name">Last name</option>
          <option value="age">Age</option>
          <option value="nationality">Nationality</option>
        </select>
      </label>
      <label>
        <span>Sort direction</span>
        <select
          value={direction}
          onChange={(event) =>
            onDirectionChange(event.target.value as DirectoryQuery['direction'])
          }
        >
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </label>
    </div>
  );
}
