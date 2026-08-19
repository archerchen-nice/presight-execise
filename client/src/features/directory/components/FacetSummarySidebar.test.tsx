import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FacetSummarySidebar } from './FacetSummarySidebar';

describe('FacetSummarySidebar', () => {
  it('shows read-only nationality and hobby counts in API order', () => {
    render(
      <FacetSummarySidebar
        facets={{
          nationalities: [
            { value: 'Canadian', count: 12 },
            { value: 'Brazilian', count: 8 },
          ],
          hobbies: [
            { value: 'Chess', count: 10 },
            { value: 'Reading', count: 7 },
          ],
        }}
      />,
    );

    const sidebar = screen.getByRole('complementary', {
      name: 'Top filters for current results',
    });
    expect(within(sidebar).getByText('Nationalities')).toHaveClass(
      'facet-summary-sidebar__title',
    );
    expect(within(sidebar).getByText('Hobbies')).toHaveClass(
      'facet-summary-sidebar__title',
    );
    expect(within(sidebar).getAllByRole('listitem')).toHaveLength(4);
    expect(within(sidebar).getByText('Canadian')).toBeVisible();
    expect(within(sidebar).getByText('12')).toBeVisible();
    expect(within(sidebar).queryByRole('button')).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link')).not.toBeInTheDocument();
  });
});
