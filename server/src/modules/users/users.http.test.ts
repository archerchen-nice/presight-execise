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

  it('returns the default page with pagination and facets', async () => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get('/api/users');

    expect(response.status).toBe(200);
    expect(response.body.data.users).toHaveLength(40);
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
  });

  it('supports combined repeated filters and sorting', async () => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get(
      '/api/users?q=alice&nationality=Brazilian&nationality=canadian&hobby=reading&hobby=Chess&sort=age&direction=desc',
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
  });

  it.each([
    ['/api/users?hobby=', ['hobby']],
    ['/api/users?sort=id', ['sort']],
    ['/api/users?page=0', ['page']],
  ])('returns 400 for invalid query parameters', async (url, fields) => {
    const response = await request(
      createApp({ database: testDatabase.database }),
    ).get(url as string);

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: 'INVALID_QUERY',
      fields,
    });
  });
});
