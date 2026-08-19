import type { FacetValue } from '../api/types';

interface FacetSummarySidebarProps {
  facets: {
    nationalities: readonly FacetValue[];
    hobbies: readonly FacetValue[];
  };
}

export function FacetSummarySidebar({ facets }: FacetSummarySidebarProps) {
  return (
    <aside
      className="facet-summary-sidebar"
      aria-label="Top filters for current results"
    >
      <FacetList title="Nationalities" values={facets.nationalities} />
      <FacetList title="Hobbies" values={facets.hobbies} />
    </aside>
  );
}

function FacetList({
  title,
  values,
}: {
  title: string;
  values: readonly FacetValue[];
}) {
  return (
    <section>
      <h2 className="facet-summary-sidebar__title">{title}</h2>
      {values.length === 0 ? (
        <p className="facet-summary-sidebar__empty">No values</p>
      ) : (
        <ul>
          {values.map(({ value, count }) => (
            <li key={value.toLocaleLowerCase('en-US')}>
              <span>{value}</span>
              <span className="facet-count">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
