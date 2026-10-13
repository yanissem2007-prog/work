import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

/**
 * Shared integration-test harness: an in-memory MongoDB, the real Express app
 * and helpers to create authenticated users. Env is set before the app is
 * imported so config validation sees test values.
 *
 *   const h = useTestApp();
 *   it('...', async () => { const { token } = await h.user('a'); ... });
 */
export function useTestApp() {
  let mongo: MongoMemoryServer;
  const ctx = {
    app: undefined as unknown as Express,

    /** Registers a user and returns its access token and id. */
    async user(
      n: string,
      extra: Partial<{
        role: 'student' | 'recruiter' | 'company' | 'university' | 'moderator' | 'admin';
        universityName: string;
        companyName: string;
        name: string;
      }> = {}
    ) {
      const res = await request(ctx.app)
        .post('/api/v1/auth/register')
        .send({
          email: `u${n}@work.dz`,
          password: 'password123',
          name: extra.name ?? `Amine ${n}`,
          handle: `amine_${n}`,
          ...extra
        });
      expect(res.status).toBe(201);
      return {
        token: res.body.data.accessToken as string,
        id: (res.body.data.user._id ?? res.body.data.user.id) as string,
        handle: res.body.data.user.handle as string
      };
    },

    auth: (token: string) => ({ Authorization: `Bearer ${token}` })
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    await mongoose.connect(process.env.MONGODB_URI);
    const mod = await import('../app');
    ctx.app = mod.createApp();
  }, 120_000);

  afterEach(async () => {
    const { collections } = mongoose.connection;
    for (const key of Object.keys(collections)) await collections[key].deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });

  return ctx;
}
