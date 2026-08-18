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
    expect(screen.getByText('Brazilian')).toBeVisible();
    expect(screen.getByText('42 years old')).toBeVisible();
    expect(screen.getByText('Reading')).toBeVisible();
    expect(screen.getByText('Chess')).toBeVisible();
    expect(screen.queryByText('Hiking')).not.toBeInTheDocument();
    expect(screen.getByText('+2')).toHaveAccessibleName('2 more hobbies');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('reserves avatar space and falls back to a name placeholder', () => {
    render(<UserCard user={user} />);

    const avatar = screen.getByRole('img', { name: 'Back Slash' });
    expect(avatar).toHaveAttribute('width', '80');
    expect(avatar).toHaveAttribute('height', '80');

    fireEvent.error(avatar);

    const fallback = screen.getByRole('img', { name: 'Back Slash' });
    expect(fallback).toHaveTextContent('BS');
    expect(fallback.tagName).toBe('SPAN');
  });
});
