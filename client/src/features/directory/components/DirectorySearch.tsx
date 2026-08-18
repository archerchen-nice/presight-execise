interface DirectorySearchProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}

export function DirectorySearch({
  value,
  onChange,
  onClear,
}: DirectorySearchProps) {
  return (
    <div className="directory-search">
      <label htmlFor="directory-search">Search users</label>
      <div className="directory-search__controls">
        <input
          id="directory-search"
          type="search"
          value={value}
          maxLength={100}
          placeholder="Search by first or last name"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          className="control-button"
          type="button"
          disabled={value.length === 0}
          onClick={onClear}
        >
          Clear search
        </button>
      </div>
    </div>
  );
}
