import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

/**
 * End-to-end check of GET /api/v1/agent/brief against a real Express app and
 * an in-memory MongoDB. Env vars are set before the app is imported (see
 * auth.int.test.ts for why createApp is loaded dynamically).
 */

let mongo: MongoMemoryServer;
let app: Express;

const register = async (role: 'student' | 'recruiter', n: string) => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: `u${n}@work.dz`,
      password: 'password123',
      name: 'Amine Kaci',
      handle: `amine_${n}`,
      role,
      // Recruiters must name their company at signup.
      ...(role === 'recruiter' ? { companyName: 'Yassir' } : {})
    });
  expect(res.status).toBe(201);
  return res.body.data.accessToken as string;
};

const brief = (token: string) => request(app).get('/api/v1/agent/brief').set('Authorization', `Bearer ${token}`);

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

describe('GET /api/v1/agent/brief', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/agent/brief');
    expect(res.status).toBe(401);
  });

  it('briefs a new student with readiness and foundational missions', async () => {
    const res = await brief(await register('student', '1'));
    expect(res.status).toBe(200);
    expect(res.body.data.persona).toBe('student');
    expect(res.body.data.readiness.tier).toBe('foundation');
    expect(res.body.data.hiring).toBeNull();

    const ids = res.body.data.missions.map((m: { id: string }) => m.id);
    expect(ids).toEqual(expect.arrayContaining(['createCv', 'verifyEmail']));
    for (const m of res.body.data.missions) expect(m.impact).toBeGreaterThan(0);
  });

  it('reads the open market to find the skill gap', async () => {
    const { JobModel } = await import('../jobs/jobs.model');
    const owner = new mongoose.Types.ObjectId();
    await JobModel.insertMany(
      ['Backend Engineer', 'Platform Engineer', 'DevOps Engineer'].map((title) => ({
        title,
        description: 'Build and ship services in Algiers.',
        companyId: owner,
        recruiterId: owner,
        skills: ['docker', 'node'],
        status: 'open'
      }))
    );

    const res = await brief(await register('student', '2'));
    expect(res.body.data.market.gap).toEqual({ skill: 'docker', share: 100 });
    expect(res.body.data.market.topMatch).toBeGreaterThan(0);
  });

  it('switches to a hiring desk for recruiters', async () => {
    const res = await brief(await register('recruiter', '3'));
    expect(res.status).toBe(200);
    expect(res.body.data.persona).toBe('recruiter');
    expect(res.body.data.readiness).toBeNull();
    expect(res.body.data.hiring.openJobs).toBe(0);
    expect(res.body.data.missions.map((m: { id: string }) => m.id)).toEqual(['linkCompany', 'postJob']);
  });

  it("counts a teammate's open role for every member of the company", async () => {
    const subOf = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub;
    const owner = await register('recruiter', '5');
    const member = await register('recruiter', '6');
    const { CompanyModel } = await import('../jobs/company.model');
    const { JobModel } = await import('../jobs/jobs.model');
    const company = await CompanyModel.create({
      slug: 'djezzy',
      name: 'Djezzy',
      ownerId: subOf(owner),
      members: [subOf(member)]
    });
    await JobModel.create({
      title: 'Network Engineer',
      description: 'Run the core network across Algeria.',
      companyId: company._id,
      recruiterId: subOf(owner),
      status: 'open'
    });

    const res = await brief(member);
    expect(res.body.data.hiring).toMatchObject({ companyLinked: true, openJobs: 1 });
    expect(res.body.data.missions.map((m: { id: string }) => m.id)).not.toContain('postJob');
  });

  it('stops asking for a company once the recruiter owns one', async () => {
    const token = await register('recruiter', '4');
    const userId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub as string;
    const { CompanyModel } = await import('../jobs/company.model');
    await CompanyModel.create({ slug: 'yassir', name: 'Yassir', ownerId: userId });

    const res = await brief(token);
    expect(res.body.data.hiring.companyLinked).toBe(true);
    expect(res.body.data.missions.map((m: { id: string }) => m.id)).toEqual(['postJob']);
  });
});
