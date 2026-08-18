import type { Server } from 'node:http';

import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app';

describe('createApp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not start listening while creating the application', () => {
    const listenSpy = vi
      .spyOn(express.application, 'listen')
      .mockReturnValue({} as Server);

    createApp();

    expect(listenSpy).not.toHaveBeenCalled();
  });

  it('creates an injectable Express application', async () => {
    const app = createApp();

    const response = await request(app).get('/');

    expect(response.status).toBe(404);
  });
});
