import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FilterSidebar } from './FilterSidebar';

describe('FilterSidebar', () => {
  it('renders response facets in their original order with counts and caps each group at 20', () => {
    const nationalities = Array.from({ length: 22 }, (_, index) => ({
      value: `Nationality ${index + 1}`,
      count: 30 - index,
    }));
    const hobbies = [
      { value: 'Reading', count: 12 },
      { value: 'Chess', count: 9 },
    ];

    render(
      <FilterSidebar
        facets={{ nationalities, hobbies }}
        selectedNationalities={[]}
        selectedHobbies={[]}
        onToggleNationality={vi.fn()}
        onToggleHobby={vi.fn()}
      />,
    );

    const nationalityGroup = screen.getByRole('group', {
      name: 'Nationalities',
    });
    const nationalityOptions =
      within(nationalityGroup).getAllByRole('checkbox');
    expect(nationalityOptions).toHaveLength(20);
    expect(nationalityOptions[0]).toHaveAccessibleName('Nationality 1 (30)');
    expect(nationalityOptions[19]).toHaveAccessibleName('Nationality 20 (11)');
    expect(
      screen.queryByLabelText('Nationality 21 (10)'),
    ).not.toBeInTheDocument();

    const hobbyOptions = within(
      screen.getByRole('group', { name: 'Hobbies' }),
    ).getAllByRole('checkbox');
    expect(
      hobbyOptions.map((option) => option.getAttribute('aria-label')),
    ).toEqual(['Reading (12)', 'Chess (9)']);
  });

  it('derives checked state from URL selections case-insensitively and calls toggles immediately', () => {
    const onToggleNationality = vi.fn();
    const onToggleHobby = vi.fn();

    render(
      <FilterSidebar
        facets={{
          nationalities: [{ value: 'Canadian', count: 4 }],
          hobbies: [{ value: 'Chess', count: 3 }],
        }}
        selectedNationalities={['canadian']}
        selectedHobbies={['CHESS']}
        onToggleNationality={onToggleNationality}
        onToggleHobby={onToggleHobby}
      />,
    );

    const nationality = screen.getByRole('checkbox', {
      name: 'Canadian (4)',
    });
    const hobby = screen.getByRole('checkbox', { name: 'Chess (3)' });
    expect(nationality).toBeChecked();
    expect(hobby).toBeChecked();

    fireEvent.click(nationality);
    fireEvent.click(hobby);

    expect(onToggleNationality).toHaveBeenCalledWith('Canadian');
    expect(onToggleHobby).toHaveBeenCalledWith('Chess');
  });
});
