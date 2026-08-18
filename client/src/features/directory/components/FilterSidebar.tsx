import type { FacetValue, UserDirectoryResponse } from '../api/types';

interface FilterSidebarProps {
  facets: UserDirectoryResponse['facets'];
  selectedNationalities: readonly string[];
  selectedHobbies: readonly string[];
  onToggleNationality: (value: string) => void;
  onToggleHobby: (value: string) => void;
  showHeading?: boolean;
}

export function FilterSidebar({
  facets,
  selectedNationalities,
  selectedHobbies,
  onToggleNationality,
  onToggleHobby,
  showHeading = true,
}: FilterSidebarProps) {
  return (
    <aside className="filter-sidebar" aria-label="Directory filters">
      {showHeading ? <h2>Filter users</h2> : null}
      <FacetGroup
        legend="Nationalities"
        values={facets.nationalities}
        selected={selectedNationalities}
        onToggle={onToggleNationality}
      />
      <FacetGroup
        legend="Hobbies"
        values={facets.hobbies}
        selected={selectedHobbies}
        onToggle={onToggleHobby}
      />
    </aside>
  );
}

interface FacetGroupProps {
  legend: string;
  values: readonly FacetValue[];
  selected: readonly string[];
  onToggle: (value: string) => void;
}

function FacetGroup({ legend, values, selected, onToggle }: FacetGroupProps) {
  const selectedKeys = new Set(selected.map(canonicalKey));

  return (
    <fieldset className="facet-group">
      <legend>{legend}</legend>
      <div className="facet-options">
        {values.slice(0, 20).map(({ value, count }) => {
          const accessibleName = `${value} (${count})`;
          return (
            <label
              className="facet-option"
              key={`${canonicalKey(value)}:${value}`}
            >
              <input
                type="checkbox"
                aria-label={accessibleName}
                checked={selectedKeys.has(canonicalKey(value))}
                onChange={() => onToggle(value)}
              />
              <span>{value}</span>
              <span className="facet-count">{count}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function canonicalKey(value: string) {
  return value.toLocaleLowerCase('en-US');
}
