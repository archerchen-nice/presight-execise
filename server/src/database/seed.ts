import type Database from 'better-sqlite3';

import { createSeedUsers, HOBBIES, NATIONALITIES } from './seed-data';

interface IdRow {
  id: number;
}

export function seed(database: Database.Database): boolean {
  return database.transaction(() => {
    const existingUsers = database
      .prepare('SELECT COUNT(*) AS count FROM users')
      .get() as {
      count: number;
    };

    if (existingUsers.count > 0) {
      return false;
    }

    const insertNationality = database.prepare(
      'INSERT OR IGNORE INTO nationalities (name) VALUES (?)',
    );
    const insertHobby = database.prepare(
      'INSERT OR IGNORE INTO hobbies (name) VALUES (?)',
    );
    const findNationality = database.prepare(
      'SELECT id FROM nationalities WHERE name = ? COLLATE NOCASE',
    );
    const findHobby = database.prepare(
      'SELECT id FROM hobbies WHERE name = ? COLLATE NOCASE',
    );
    const insertUser = database.prepare(`
      INSERT INTO users (id, avatar_url, first_name, last_name, age, nationality_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertUserHobby = database.prepare(
      'INSERT INTO user_hobbies (user_id, hobby_id) VALUES (?, ?)',
    );

    for (const nationality of NATIONALITIES) {
      insertNationality.run(nationality);
    }
    for (const hobby of HOBBIES) {
      insertHobby.run(hobby);
    }

    for (const user of createSeedUsers()) {
      const nationality = findNationality.get(user.nationality) as IdRow;
      insertUser.run(
        user.id,
        user.avatarUrl,
        user.firstName,
        user.lastName,
        user.age,
        nationality.id,
      );

      for (const hobbyName of user.hobbies) {
        const hobby = findHobby.get(hobbyName) as IdRow;
        insertUserHobby.run(user.id, hobby.id);
      }
    }

    return true;
  })();
}
