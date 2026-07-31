import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

/**
 * Integration test for the auth critical path: register → login → /me → refresh.
 *
 * Runs against a real Express app and a real (in-memory) MongoDB, with Redis
 * swapped for ioredis-mock via config/redis under NODE_ENV=test. No external
 * services, so it is safe in CI.
 *
 * The env vars must be set BEFORE the app (and its `env` parse) is imported, so
 * `createApp` is pulled in dynamically inside beforeAll rather than at top level.
 */

let mongo: MongoMemoryServer;
let app: Express;

const user = (n = '') => ({
  email: `sara${n}@work.dz`,
  password: 'password123',
  name: 'Sara Bouali',
  handle: `sara_b${n}`,
  role: 'student' as const
});

/** Pull the refresh cookie out of a Set-Cookie header for the refresh test. */
function refreshCookie(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = (raw ?? []).find((c) => c.startsWith('work_rt='));
  return cookie?.split(';')[0] ?? '';
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  const mod = await import('../../app');
  app = mod.createApp();
}, 120_000);

afterEach(async () => {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) await collections[key].deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('POST /api/v1/auth/register', () => {
  it('creates an account and returns an access token', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user());
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.email).toBe('sara@work.dz');
    // The refresh token comes back as an httpOnly cookie, not in the body.
    expect(refreshCookie(res)).toMatch(/^work_rt=/);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email or handle with 409', async () => {
    await request(app).post('/api/v1/auth/register').send(user());
    const res = await request(app).post('/api/v1/auth/register').send(user());
    expect(res.status).toBe(409);
  });

  it('rejects a too-short password with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...user(), password: 'short' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with correct credentials', async () => {
    await request(app).post('/api/v1/auth/register').send(user());
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'sara@work.dz', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(refreshCookie(res)).toMatch(/^work_rt=/);
  });

  it('rejects a wrong password with 401', async () => {
    await request(app).post('/api/v1/auth/register').send(user());
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'sara@work.dz', password: 'wrongpass1' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@work.dz', password: 'password123' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns the current user with a valid token', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(user());
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('sara@work.dz');
  });

  it('rejects a request with no token as 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('issues a fresh access token from the refresh cookie', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(user());
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie(reg));
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
  });

  it('rejects a missing or invalid refresh token with 401', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', 'work_rt=garbage.token.value');
    expect(res.status).toBe(401);
  });
});
