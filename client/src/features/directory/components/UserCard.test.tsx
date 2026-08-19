import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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
    render(<UserCard user={user} />);

    expect(screen.getByRole('heading', { name: 'Back Slash' })).toBeVisible();
    expect(screen.getByText('Brazilian 42')).toBeVisible();
    expect(screen.queryByText('Brazilian · 42')).not.toBeInTheDocument();
    expect(screen.queryByText(/years old/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Nationality')).not.toBeInTheDocument();
    expect(screen.queryByText('Age')).not.toBeInTheDocument();
    expect(screen.getByText('Reading')).toBeVisible();
    expect(screen.getByText('Chess')).toBeVisible();
    expect(screen.queryByText('Hiking')).not.toBeInTheDocument();
    expect(screen.getByText('+2')).toHaveAccessibleName('2 more hobbies');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('reserves avatar space and falls back to a name placeholder', () => {
    const { rerender } = render(<UserCard user={user} />);

    const avatar = screen.getByRole('img', { name: 'Back Slash' });
    expect(avatar).toHaveAttribute('width', '80');
    expect(avatar).toHaveAttribute('height', '80');

    fireEvent.error(avatar);

    const fallback = screen.getByRole('img', { name: 'Back Slash' });
    expect(fallback).toHaveTextContent('BS');
    expect(fallback.tagName).toBe('SPAN');

    rerender(<UserCard user={{ ...user, id: 6 }} />);
    expect(screen.getByRole('img', { name: 'Back Slash' }).tagName).toBe('IMG');

    const updatedUser = {
      ...user,
      avatar: 'https://example.com/avatars/new.png',
      firstName: 'New',
      lastName: 'Person',
    };
    rerender(<UserCard user={updatedUser} />);

    const recoveredAvatar = screen.getByRole('img', { name: 'New Person' });
    expect(recoveredAvatar.tagName).toBe('IMG');
    expect(recoveredAvatar).toHaveAttribute('src', updatedUser.avatar);

    rerender(<UserCard user={user} />);
    expect(screen.getByRole('img', { name: 'Back Slash' }).tagName).toBe('IMG');
  });

  it('renders hostile profile strings only as inert text', () => {
    const hostileUser: DirectoryUser = {
      ...user,
      firstName: '<script>alert(1)</script>',
      lastName: '<img src=x onerror=alert(2)>',
      nationality: '<svg onload=alert(3)>',
      hobbies: ['<img src=x onerror=alert(4)>'],
    };

    const { container } = render(<UserCard user={hostileUser} />);

    expect(screen.getByText(/<svg onload=alert\(3\)>/)).toBeVisible();
    expect(screen.getByText('<img src=x onerror=alert(4)>')).toBeVisible();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.innerHTML).not.toContain('dangerouslySetInnerHTML');
  });
});
