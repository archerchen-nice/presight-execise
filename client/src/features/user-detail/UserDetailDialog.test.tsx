import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { DirectoryUser } from '../directory/api/types';
import { UserDetailDialog } from './UserDetailDialog';

const user: DirectoryUser = {
  id: 5,
  avatar: 'https://example.com/avatars/5.png',
  firstName: 'Back',
  lastName: 'Slash',
  age: 42,
  nationality: 'Brazilian',
  hobbies: ['Reading', 'Chess', 'Hiking', 'Photography'],
};

describe('UserDetailDialog', () => {
  it('renders every loaded field and all hobbies without fetching', () => {
    const fetcher = vi.spyOn(globalThis, 'fetch');
    render(<UserDetailDialog user={user} open onClose={vi.fn()} />);

    expect(screen.getByRole('dialog')).toHaveAccessibleName('Back Slash');
    expect(screen.getByText('User ID')).toBeVisible();
    expect(screen.getByText('5')).toBeVisible();
    expect(screen.getByText('First name')).toBeVisible();
    expect(screen.getByText('Back', { selector: 'dd' })).toBeVisible();
    expect(screen.getByText('Last name')).toBeVisible();
    expect(screen.getByText('Slash', { selector: 'dd' })).toBeVisible();
    for (const hobby of user.hobbies) {
      expect(screen.getByText(hobby)).toBeVisible();
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('uses one close path for button, Escape, and backdrop only', async () => {
    const interaction = userEvent.setup();
    const onClose = vi.fn();
    render(<UserDetailDialog user={user} open onClose={onClose} />);
    const dialog = screen.getByRole('dialog');

    await interaction.click(
      screen.getByRole('button', { name: 'Close details' }),
    );
    fireEvent(
      dialog,
      new Event('cancel', { bubbles: false, cancelable: true }),
    );
    fireEvent.click(dialog);
    fireEvent.click(screen.getByRole('heading', { name: 'Back Slash' }));

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('focuses close and keeps Tab within the open dialog', async () => {
    const interaction = userEvent.setup();
    render(<UserDetailDialog user={user} open onClose={vi.fn()} />);
    const close = screen.getByRole('button', { name: 'Close details' });

    expect(close).toHaveFocus();
    await interaction.tab();
    expect(close).toHaveFocus();
    await interaction.tab({ shift: true });
    expect(close).toHaveFocus();
  });

  it('renders hostile detail fields only as text nodes', () => {
    const hostileUser: DirectoryUser = {
      ...user,
      firstName: '<script>alert(1)</script>',
      lastName: '<img src=x onerror=alert(2)>',
      nationality: '<svg onload=alert(3)>',
      hobbies: ['<img src=x onerror=alert(4)>'],
    };

    const { container } = render(
      <UserDetailDialog user={hostileUser} open onClose={vi.fn()} />,
    );

    expect(screen.getByText('<svg onload=alert(3)>')).toBeVisible();
    expect(screen.getByText('<img src=x onerror=alert(4)>')).toBeVisible();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });
});
