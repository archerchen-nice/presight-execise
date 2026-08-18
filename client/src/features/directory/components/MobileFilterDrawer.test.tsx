import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { MobileFilterDrawer } from './MobileFilterDrawer';

const props = {
  facets: {
    nationalities: [{ value: 'Canadian', count: 7 }],
    hobbies: [{ value: 'Chess', count: 5 }],
  },
  selectedNationalities: [] as string[],
  selectedHobbies: [] as string[],
  onToggleNationality: vi.fn(),
  onToggleHobby: vi.fn(),
};

describe('MobileFilterDrawer', () => {
  it('opens from a labeled 44px trigger and applies a filter immediately', async () => {
    const interaction = userEvent.setup();
    const onToggleNationality = vi.fn();
    render(
      <MobileFilterDrawer
        {...props}
        onToggleNationality={onToggleNationality}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Filters' });
    expect(trigger).toHaveClass('mobile-filter-trigger');
    await interaction.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Filter users' })).toBeVisible();

    await interaction.click(
      screen.getByRole('checkbox', { name: 'Canadian (7)' }),
    );
    expect(onToggleNationality).toHaveBeenCalledWith('Canadian');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('closes by button, Escape, and backdrop, but not panel content', async () => {
    const interaction = userEvent.setup();
    render(<MobileFilterDrawer {...props} />);
    const trigger = screen.getByRole('button', { name: 'Filters' });

    await interaction.click(trigger);
    await interaction.click(
      screen.getByRole('button', { name: 'Close filters' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await interaction.click(trigger);
    const dialog = screen.getByRole('dialog');
    fireEvent(
      dialog,
      new Event('cancel', { bubbles: false, cancelable: true }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await interaction.click(trigger);
    fireEvent.click(screen.getByRole('heading', { name: 'Filter users' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    fireEvent.click(screen.getByRole('dialog'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes at the desktop breakpoint and restores trigger focus', async () => {
    const interaction = userEvent.setup();
    render(<MobileFilterDrawer {...props} />);
    const trigger = screen.getByRole('button', { name: 'Filters' });

    await interaction.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Filter users' })).toBeVisible();

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 768,
    });
    fireEvent(window, new Event('resize'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(props.onToggleNationality).not.toHaveBeenCalled();
    expect(props.onToggleHobby).not.toHaveBeenCalled();
  });
});
