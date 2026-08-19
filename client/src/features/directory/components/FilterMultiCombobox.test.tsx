import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FilterMultiCombobox } from './FilterMultiCombobox';

const props = {
  label: 'Nationalities',
  dictionary: ['Brazilian', 'Canadian', 'Emirati', 'Japanese'],
  facets: [
    { value: 'Canadian', count: 12 },
    { value: 'Brazilian', count: 8 },
  ],
  selected: [] as string[],
  onToggle: vi.fn(),
};

describe('FilterMultiCombobox', () => {
  it('shows dynamic facet counts by default and filters the complete dictionary from input', async () => {
    const interaction = userEvent.setup();
    render(<FilterMultiCombobox {...props} />);

    const combobox = screen.getByRole('combobox', { name: 'Nationalities' });
    await interaction.click(combobox);
    expect(screen.getByRole('option', { name: 'Canadian 12' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Brazilian 8' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Japanese' })).toBeNull();

    await interaction.type(combobox, 'jap');
    expect(screen.getByRole('option', { name: 'Japanese' })).toBeVisible();
    expect(screen.queryByRole('option', { name: /Canadian/ })).toBeNull();
  });

  it('supports mouse and keyboard multi-selection without closing the list', async () => {
    const interaction = userEvent.setup();
    const onToggle = vi.fn();
    const { rerender } = render(
      <FilterMultiCombobox
        {...props}
        selected={['Canadian']}
        onToggle={onToggle}
      />,
    );

    const combobox = screen.getByRole('combobox', { name: 'Nationalities' });
    await interaction.click(combobox);
    const listbox = screen.getByRole('listbox', { name: 'Nationalities' });
    expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    const selectedOption = within(listbox).getByRole('option', {
      name: 'Canadian 12',
    });
    expect(selectedOption).toHaveAttribute('aria-selected', 'true');
    expect(selectedOption).toHaveAttribute('tabindex', '-1');

    await interaction.click(
      within(listbox).getByRole('option', { name: 'Brazilian 8' }),
    );
    expect(onToggle).toHaveBeenCalledWith('Brazilian');
    expect(screen.getByRole('listbox')).toBeVisible();

    await interaction.click(combobox);
    await interaction.keyboard('{ArrowDown}{Enter}');
    expect(onToggle).toHaveBeenCalledWith('Canadian');
    rerender(
      <FilterMultiCombobox
        {...props}
        facets={[]}
        selected={['Canadian']}
        onToggle={onToggle}
      />,
    );
    expect(combobox).not.toHaveAttribute('aria-activedescendant');
    await interaction.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(combobox).toHaveFocus();
  });
});
