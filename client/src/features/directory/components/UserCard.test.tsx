import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { DirectoryUser } from '../api/types';
import { UserCard } from './UserCard';

const user: DirectoryUser = {
  id: 5,
  avatar: 'https://example.com/avatars/5.png',
  firstName: 'Back',
  lastName: 'Slash',
  age: 42,
  nationality: 'Brazilian',
  hobbies: ['Reading', 'Chess', 'Hiking', 'Photography'],
};

describe('UserCard', () => {
  it('shows identity, demographics, two hobbies, and the remaining count', () => {
    render(<UserCard user={user} onOpen={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Back Slash' })).toBeVisible();
    expect(screen.getByText('Brazilian')).toBeVisible();
    expect(screen.getByText('42 years old')).toBeVisible();
    expect(screen.getByText('Reading')).toBeVisible();
    expect(screen.getByText('Chess')).toBeVisible();
    expect(screen.queryByText('Hiking')).not.toBeInTheDocument();
    expect(screen.getByText('+2')).toHaveAccessibleName('2 more hobbies');
    expect(
      screen.getByRole('button', { name: /view details for back slash/i }),
    ).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('opens from click, Enter, and Space using native button behavior', async () => {
    const interaction = userEvent.setup();
    const onOpen = vi.fn();
    render(<UserCard user={user} onOpen={onOpen} />);
    const card = screen.getByRole('button', {
      name: /view details for back slash/i,
    });

    await interaction.click(card);
    card.focus();
    await interaction.keyboard('{Enter}');
    await interaction.keyboard(' ');

    expect(onOpen).toHaveBeenCalledTimes(3);
    expect(onOpen).toHaveBeenLastCalledWith(user, card);
  });

  it('reserves avatar space and falls back to a name placeholder', () => {
    const { rerender } = render(<UserCard user={user} onOpen={vi.fn()} />);

    const avatar = screen.getByRole('img', { name: 'Back Slash' });
    expect(avatar).toHaveAttribute('width', '80');
    expect(avatar).toHaveAttribute('height', '80');

    fireEvent.error(avatar);

    const fallback = screen.getByRole('img', { name: 'Back Slash' });
    expect(fallback).toHaveTextContent('BS');
    expect(fallback.tagName).toBe('SPAN');

    rerender(<UserCard user={{ ...user, id: 6 }} onOpen={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Back Slash' }).tagName).toBe('IMG');

    const updatedUser = {
      ...user,
      avatar: 'https://example.com/avatars/new.png',
      firstName: 'New',
      lastName: 'Person',
    };
    rerender(<UserCard user={updatedUser} onOpen={vi.fn()} />);

    const recoveredAvatar = screen.getByRole('img', { name: 'New Person' });
    expect(recoveredAvatar.tagName).toBe('IMG');
    expect(recoveredAvatar).toHaveAttribute('src', updatedUser.avatar);

    rerender(<UserCard user={user} onOpen={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Back Slash' }).tagName).toBe('IMG');
  });

  it('keeps the semantic button free of non-phrasing card content', () => {
    render(<UserCard user={user} onOpen={vi.fn()} />);

    expect(screen.getByRole('button')).toBeEmptyDOMElement();
  });

  it('renders hostile profile strings only as inert text', () => {
    const hostileUser: DirectoryUser = {
      ...user,
      firstName: '<script>alert(1)</script>',
      lastName: '<img src=x onerror=alert(2)>',
      nationality: '<svg onload=alert(3)>',
      hobbies: ['<img src=x onerror=alert(4)>'],
    };

    const { container } = render(
      <UserCard user={hostileUser} onOpen={vi.fn()} />,
    );

    expect(screen.getByText('<svg onload=alert(3)>')).toBeVisible();
    expect(screen.getByText('<img src=x onerror=alert(4)>')).toBeVisible();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.innerHTML).not.toContain('dangerouslySetInnerHTML');
  });
});
