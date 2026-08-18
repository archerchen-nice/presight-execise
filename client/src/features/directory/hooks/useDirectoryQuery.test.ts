import { describe, expect, it } from 'vitest';

import { directoryQueryKey } from './useDirectoryQuery';

describe('directoryQueryKey', () => {
  it('contains page and all five normalized condition categories with stable arrays', () => {
    expect(
      directoryQueryKey(
        {
          q: 'Anne Marie',
          nationalities: ['Brazilian', 'Canadian'],
          hobbies: ['Chess', 'Reading'],
          sort: 'age',
          direction: 'desc',
        },
        1,
      ),
    ).toEqual([
      'directory',
      'users',
      1,
      'Anne Marie',
      ['Brazilian', 'Canadian'],
      ['Chess', 'Reading'],
      'age',
      'desc',
    ]);
  });

  it('changes when each individual condition changes', () => {
    const base = {
      q: '',
      nationalities: [] as string[],
      hobbies: [] as string[],
      sort: 'first_name' as const,
      direction: 'asc' as const,
    };
    const baseKey = directoryQueryKey(base, 1);

    for (const changed of [
      { ...base, q: 'alice' },
      { ...base, nationalities: ['Canadian'] },
      { ...base, hobbies: ['Chess'] },
      { ...base, sort: 'age' as const },
      { ...base, direction: 'desc' as const },
    ]) {
      expect(directoryQueryKey(changed, 1)).not.toEqual(baseKey);
    }
  });
});
