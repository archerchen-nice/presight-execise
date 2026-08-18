import type { DirectoryQuery } from '../api/types';

interface SelectedFiltersProps {
  query: DirectoryQuery;
  onRemoveNationality: (value: string) => void;
  onRemoveHobby: (value: string) => void;
  onClearAll: () => void;
}

export function SelectedFilters({
  query,
  onRemoveNationality,
  onRemoveHobby,
  onClearAll,
}: SelectedFiltersProps) {
  const hasConditions =
    Boolean(query.q) ||
    query.nationalities.length > 0 ||
    query.hobbies.length > 0;
  if (!hasConditions) return null;

  return (
    <section
      className="selected-filters"
      aria-labelledby="selected-filters-title"
    >
      <div className="selected-filters__heading">
        <h2 id="selected-filters-title">Selected filters</h2>
        <button className="control-button" type="button" onClick={onClearAll}>
          Clear all conditions
        </button>
      </div>
      {(query.nationalities.length > 0 || query.hobbies.length > 0) && (
        <ul className="selected-filter-list">
          {query.nationalities.map((value) => (
            <li key={`nationality:${value}`}>
              <span>Nationality: {value}</span>
              <button
                type="button"
                aria-label={`Remove nationality ${value}`}
                onClick={() => onRemoveNationality(value)}
              >
                Remove
              </button>
            </li>
          ))}
          {query.hobbies.map((value) => (
            <li key={`hobby:${value}`}>
              <span>Hobby: {value}</span>
              <button
                type="button"
                aria-label={`Remove hobby ${value}`}
                onClick={() => onRemoveHobby(value)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
