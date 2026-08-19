import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../app';
import { migrate } from '../../database/migrate';
import { seed } from '../../database/seed';
import { createTestDatabase, type TestDatabase } from '../../test/database';

describe('GET /api/dictionary/filter', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
    seed(testDatabase.database);
  });

  afterEach(() => testDatabase.close());

  it('returns complete database dictionaries in stable order', async () => {
    testDatabase.database
      .prepare('INSERT INTO nationalities (name) VALUES (?)')
      .run('Zulu Test Nationality');
    testDatabase.database
      .prepare('INSERT INTO hobbies (name) VALUES (?)')
      .run('Zulu Test Hobby');

    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get('/api/dictionary/filter');

    expect(response.status).toBe(200);
    expect(response.body.data.nationalities).toHaveLength(27);
    expect(response.body.data.hobbies).toHaveLength(29);
    expect(response.body.data.nationalities).toContain('Zulu Test Nationality');
    expect(response.body.data.hobbies).toContain('Zulu Test Hobby');
    expect(response.body.data.nationalities).toEqual(
      [...response.body.data.nationalities].sort((left, right) =>
        left.localeCompare(right, 'en-US', { sensitivity: 'base' }),
      ),
    );
    expect(response.body.data.hobbies).toEqual(
      [...response.body.data.hobbies].sort((left, right) =>
        left.localeCompare(right, 'en-US', { sensitivity: 'base' }),
      ),
    );
  });
});
