import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { DirectoryQuery } from '../api/types';
import { SelectedFilters } from './SelectedFilters';

const query: DirectoryQuery = {
  q: '',
  nationalities: [],
  hobbies: [],
  sort: 'age',
  direction: 'desc',
};

describe('SelectedFilters', () => {
  it('shows URL-selected values even when absent from facets or yielding zero results', () => {
    render(
      <SelectedFilters
        query={{
          ...query,
          nationalities: ['Atlantian', 'Canadian'],
          hobbies: ['Moonwalking'],
        }}
        onRemoveNationality={vi.fn()}
        onRemoveHobby={vi.fn()}
        onClearAll={vi.fn()}
      />,
    );

    expect(screen.getByText('Nationality: Atlantian')).toBeVisible();
    expect(screen.getByText('Nationality: Canadian')).toBeVisible();
    expect(screen.getByText('Hobby: Moonwalking')).toBeVisible();
  });

  it('removes individual values and enables clear all for search or filters', () => {
    const onRemoveNationality = vi.fn();
    const onRemoveHobby = vi.fn();
    const onClearAll = vi.fn();
    const { rerender } = render(
      <SelectedFilters
        query={{ ...query, nationalities: ['Canadian'], hobbies: ['Chess'] }}
        onRemoveNationality={onRemoveNationality}
        onRemoveHobby={onRemoveHobby}
        onClearAll={onClearAll}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove nationality Canadian' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove hobby Chess' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Clear all conditions' }),
    );

    expect(onRemoveNationality).toHaveBeenCalledWith('Canadian');
    expect(onRemoveHobby).toHaveBeenCalledWith('Chess');
    expect(onClearAll).toHaveBeenCalledOnce();

    rerender(
      <SelectedFilters
        query={{ ...query, q: 'alice' }}
        onRemoveNationality={onRemoveNationality}
        onRemoveHobby={onRemoveHobby}
        onClearAll={onClearAll}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Clear all conditions' }),
    ).toBeEnabled();
    expect(screen.queryByText(/^Search:/)).not.toBeInTheDocument();
  });

  it('does not render when there is no search or selected filter', () => {
    const { container } = render(
      <SelectedFilters
        query={query}
        onRemoveNationality={vi.fn()}
        onRemoveHobby={vi.fn()}
        onClearAll={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
