export interface SeedUser {
  id: number;
  avatarUrl: string;
  firstName: string;
  lastName: string;
  age: number;
  nationality: string;
  hobbies: string[];
}

export const NATIONALITIES = [
  'Emirati',
  'Canadian',
  'Brazilian',
  'British',
  'American',
  'French',
  'German',
  'Indian',
  'Pakistani',
  'Filipino',
  'Australian',
  'Japanese',
  'Korean',
  'Chinese',
  'Singaporean',
  'Malaysian',
  'Indonesian',
  'Egyptian',
  'Jordanian',
  'Lebanese',
  'Saudi',
  'Moroccan',
  'Spanish',
  'Italian',
  'Nigerian',
  'Kenyan',
] as const;

export const HOBBIES = [
  'Reading',
  'Chess',
  'Hiking',
  'Photography',
  'Cooking',
  'Cycling',
  'Painting',
  'Running',
  'Swimming',
  'Travel',
  'Gardening',
  'Football',
  'Basketball',
  'Yoga',
  'Pottery',
  'Calligraphy',
  'Bird Watching',
  'Board Games',
  'Creative Writing',
  'Rock Climbing',
  'Table Tennis',
  'Video Games',
  'Woodworking',
  'Astronomy',
  'Sailing',
  'Dancing',
  'Knitting',
  'Volunteering',
] as const;

const FIRST_NAMES = [
  'Amina',
  'Noah',
  'Maya',
  'Liam',
  'Sofia',
  'Omar',
  'Zara',
  'Ethan',
  'Leila',
  'Lucas',
  'Priya',
  'Mateo',
] as const;

const LAST_NAMES = [
  'Silva',
  'Khan',
  'Smith',
  'Garcia',
  'Patel',
  'Kim',
  'Brown',
  'Martin',
  'Chen',
  'Wilson',
  'Johnson',
  'Davis',
  'Rodriguez',
  'Martinez',
  'Lee',
  'Walker',
  'Thompson',
  'Nguyen',
  'Hassan',
  'Rossi',
] as const;

const AVATAR_URLS = [
  '/avatars/avatar-1.jpg',
  '/avatars/avatar-2.jpg',
  '/avatars/avatar-3.jpg',
  '/avatars/avatar-4.jpg',
  '/avatars/avatar-5.jpg',
] as const;

const BOUNDARY_USERS: SeedUser[] = [
  boundaryUser(1, 'Anne Marie', "O'Neil", 16, 'Emirati', []),
  boundaryUser(2, 'alice', 'McDonald', 80, 'Canadian', ['Reading']),
  boundaryUser(3, 'ALICE', 'MacDonald', 35, 'Canadian', ['Reading', 'Chess']),
  boundaryUser(4, 'Percent%', 'Under_score', 35, 'Canadian', [
    'Reading',
    'Chess',
    'Hiking',
  ]),
  boundaryUser(5, 'Back\\Slash', 'Tie', 42, 'Brazilian', HOBBIES.slice(0, 10)),
  boundaryUser(6, 'Same', 'Tie', 42, 'Brazilian', HOBBIES.slice(0, 4)),
  boundaryUser(7, 'Same', 'Taylor', 42, 'Brazilian', HOBBIES.slice(0, 4)),
];

export function createSeedUsers(total = 240): SeedUser[] {
  if (total < BOUNDARY_USERS.length) {
    throw new RangeError(
      `Seed user total must be at least ${BOUNDARY_USERS.length}`,
    );
  }

  const generated = Array.from(
    { length: total - BOUNDARY_USERS.length },
    (_, offset) => {
      const id = offset + BOUNDARY_USERS.length + 1;
      const hobbyCount = id % 11;

      return {
        id,
        avatarUrl: avatarUrl(id),
        firstName: FIRST_NAMES[(id * 5) % FIRST_NAMES.length]!,
        lastName:
          LAST_NAMES[
            Math.floor(offset / FIRST_NAMES.length) % LAST_NAMES.length
          ]!,
        age: 18 + ((id * 7) % 63),
        nationality: NATIONALITIES[(id * 11) % NATIONALITIES.length]!,
        hobbies: Array.from(
          { length: hobbyCount },
          (_, hobbyOffset) =>
            HOBBIES[(id * 7 + hobbyOffset * 5) % HOBBIES.length]!,
        ),
      };
    },
  );

  return [...BOUNDARY_USERS, ...generated];
}

function boundaryUser(
  id: number,
  firstName: string,
  lastName: string,
  age: number,
  nationality: string,
  hobbies: readonly string[],
): SeedUser {
  return {
    id,
    avatarUrl: avatarUrl(id),
    firstName,
    lastName,
    age,
    nationality,
    hobbies: [...hobbies],
  };
}

function avatarUrl(id: number): string {
  return AVATAR_URLS[(id * 37 + 11) % AVATAR_URLS.length]!;
}
