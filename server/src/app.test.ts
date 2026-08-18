import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app';

describe('createApp', () => {
  it('creates an injectable Express application without opening a fixed port', async () => {
    const app = createApp();

    const response = await request(app).get('/');

    expect(response.status).toBe(404);
  });
});
