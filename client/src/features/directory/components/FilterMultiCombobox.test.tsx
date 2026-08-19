import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FilterMultiCombobox } from './FilterMultiCombobox';

const props = {
  label: 'Nationalities',
  dictionary: ['Brazilian', 'Canadian', 'Emirati', 'Japanese'],
  selected: [] as string[],
  onToggle: vi.fn(),
};

describe('FilterMultiCombobox', () => {
  it('shows and searches the complete dictionary without facet counts', async () => {
    const interaction = userEvent.setup();
    render(<FilterMultiCombobox {...props} />);

    const combobox = screen.getByRole('combobox', { name: 'Nationalities' });
    await interaction.click(combobox);
    expect(screen.getByRole('option', { name: 'Canadian' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Brazilian' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Emirati' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Japanese' })).toBeVisible();
    expect(screen.queryByText('12')).not.toBeInTheDocument();

    await interaction.type(combobox, 'jap');
    expect(screen.getByRole('option', { name: 'Japanese' })).toBeVisible();
    expect(screen.queryByRole('option', { name: /Canadian/ })).toBeNull();
  });

  it('supports mouse and keyboard multi-selection without closing the list', async () => {
    const interaction = userEvent.setup();
    const onToggle = vi.fn();
    render(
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
      name: 'Canadian',
    });
    expect(selectedOption).toHaveAttribute('aria-selected', 'true');
    expect(selectedOption).toHaveAttribute('tabindex', '-1');

    await interaction.click(
      within(listbox).getByRole('option', { name: 'Brazilian' }),
    );
    expect(onToggle).toHaveBeenCalledWith('Brazilian');
    expect(screen.getByRole('listbox')).toBeVisible();

    await interaction.click(combobox);
    await interaction.keyboard('{ArrowDown}{Enter}');
    expect(onToggle).toHaveBeenLastCalledWith('Brazilian');
    await interaction.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(combobox).toHaveFocus();
  });
});
