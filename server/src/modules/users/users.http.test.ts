import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../app';
import { migrate } from '../../database/migrate';
import { seed } from '../../database/seed';
import { createTestDatabase, type TestDatabase } from '../../test/database';

describe('GET /api/users', () => {
  let testDatabase: TestDatabase;

  beforeEach(() => {
    testDatabase = createTestDatabase();
    migrate(testDatabase.database);
    seed(testDatabase.database);
  });

  afterEach(() => testDatabase.close());

  it('returns the default first-name ascending page and the unified success DTO', async () => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get('/api/users');

    expect(response.status).toBe(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.body.data.users).toHaveLength(40);
    expect(
      response.body.data.users.slice(0, 3).map(({ id }: { id: number }) => id),
    ).toEqual([2, 3, 12]);
    expect(response.body.data.pagination).toEqual({
      page: 1,
      pageSize: 40,
      total: 240,
      totalPages: 6,
      hasNextPage: true,
    });
    expect(response.body.data.query).toEqual({
      q: '',
      nationalities: [],
      hobbies: [],
      sort: 'first_name',
      direction: 'asc',
    });
    expect(response.body.data.facets.nationalities).toHaveLength(20);
    expect(response.body.data.facets.hobbies).toHaveLength(20);
    expect(response.body.data.facets.nationalities[0]).toEqual({
      value: expect.any(String),
      count: expect.any(Number),
    });
    expect(response.body.data.facets.hobbies[0]).toEqual({
      value: expect.any(String),
      count: expect.any(Number),
    });
  });

  it('supports combined repeated filters and returns normalized query values', async () => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get(
      '/api/users?q=alice&nationality=Brazilian&nationality=canadian&nationality=CANADIAN&hobby=reading&hobby=Chess&hobby=READING&sort=age&direction=desc&page=1&pageSize=5',
    );

    expect(response.status).toBe(200);
    expect(
      response.body.data.users.map(({ id }: { id: number }) => id),
    ).toEqual([3]);
    expect(response.body.data.query).toEqual({
      q: 'alice',
      nationalities: ['Brazilian', 'canadian'],
      hobbies: ['Chess', 'reading'],
      sort: 'age',
      direction: 'desc',
    });
    expect(response.body.data.query).not.toHaveProperty('page');
  });

  it.each([
    ['/api/users?hobby=', ['hobby']],
    ['/api/users?sort=id', ['sort']],
    ['/api/users?page=0&pageSize=200', expect.arrayContaining(['page'])],
  ])('returns a safe INVALID_QUERY response for %s', async (url, fields) => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get(url as string);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_QUERY',
        message: 'The query parameters are invalid.',
        fields,
      },
    });
  });

  it('returns NOT_FOUND for an unknown API route', async () => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get('/api/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'API route not found.' },
    });
  });

  it('returns a safe INTERNAL_ERROR without SQL, paths, or stack details', async () => {
    const response = await request(
      createApp({
        database: testDatabase.database,
        getDirectory: () => {
          throw new Error(
            'SQLITE_ERROR SELECT secret FROM /private/server/database.sqlite\nstack',
          );
        },
      }),
    ).get('/api/users');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /SQLITE|SELECT|private|stack/i,
    );
  });
});
