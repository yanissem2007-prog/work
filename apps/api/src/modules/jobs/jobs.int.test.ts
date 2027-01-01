import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

/**
 * Mass-assignment guards on the recruiter/company PATCH routes: only editable
 * content may change — never ownership, trust badges or counters.
 * Env is set before the app is imported (see auth.int.test.ts).
 */

let mongo: MongoMemoryServer;
let app: Express;

async function recruiter(n: string) {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: `r${n}@work.dz`,
      password: 'password123',
      name: 'Nadia Belkacem',
      handle: `nadia_${n}`,
      role: 'recruiter',
      companyName: 'Yassir'
    });
  expect(res.status).toBe(201);
  return res.body.data.accessToken as string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function companyFor(token: string, slug: string) {
  const res = await request(app).post('/api/v1/companies').set(auth(token)).send({ slug, name: slug });
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; slug: string };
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

describe('PATCH /api/v1/companies/:slug', () => {
  it('updates content but ignores trust and ownership fields', async () => {
    const token = await recruiter('1');
    await companyFor(token, 'yassir');

    const res = await request(app)
      .patch('/api/v1/companies/yassir')
      .set(auth(token))
      .send({ description: 'Super-app made in Algiers.', verified: true, followersCount: 9999, members: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.description).toBe('Super-app made in Algiers.');
    expect(res.body.data.verified).toBe(false);
    expect(res.body.data.followersCount).toBe(0);
  });
});

describe('Job.skillsNorm', () => {
  const base = { title: 'Frontend Engineer', description: 'Ship the web app.', status: 'open' as const };
  const ids = () => ({ companyId: new mongoose.Types.ObjectId(), recruiterId: new mongoose.Types.ObjectId() });

  it('is kept in lowercase on create, insertMany and update — display casing untouched', async () => {
    const { JobModel } = await import('./jobs.model');
    const created = await JobModel.create({ ...base, ...ids(), skills: ['React', ' TypeScript '] });
    await JobModel.insertMany([{ ...base, ...ids(), skills: ['Docker', 'docker'] }]);
    await JobModel.findOneAndUpdate({ _id: created._id }, { $set: { skills: ['Next.js'] } });

    const found = await JobModel.find({ skillsNorm: { $in: ['next.js', 'docker'] } })
      .select('skills skillsNorm')
      .lean();
    expect(found.map((j) => j.skillsNorm).sort()).toEqual([['docker'], ['next.js']]);
    expect(found.find((j) => j.skillsNorm?.includes('next.js'))?.skills).toEqual(['Next.js']);
  });

  it('lets a lowercase profile skill find a capitalised job skill', async () => {
    const { JobModel } = await import('./jobs.model');
    await JobModel.create({ ...base, ...ids(), skills: ['React'] });
    expect(await JobModel.countDocuments({ skillsNorm: { $in: ['react'] } })).toBe(1);
  });
});

describe('PATCH /api/v1/jobs/:id', () => {
  it('updates content but cannot move the job to another company or fake counters', async () => {
    const token = await recruiter('2');
    const mine = await companyFor(token, 'temtem');
    const other = await companyFor(await recruiter('3'), 'sonatrach');

    const job = await request(app)
      .post('/api/v1/jobs')
      .set(auth(token))
      .send({ companyId: mine._id, title: 'Backend Engineer', description: 'Build the payments core in Algiers.' });
    expect(job.status).toBe(201);

    const res = await request(app)
      .patch(`/api/v1/jobs/${job.body.data._id}`)
      .set(auth(token))
      .send({ title: 'Senior Backend Engineer', companyId: other._id, applicantsCount: 999, viewsCount: 5000 });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Senior Backend Engineer');
    expect(String(res.body.data.companyId)).toBe(mine._id);
    expect(res.body.data.applicantsCount).toBe(0);
    expect(res.body.data.viewsCount).toBe(0);
  });

  it('rejects invalid values', async () => {
    const token = await recruiter('4');
    const mine = await companyFor(token, 'cevital');
    const job = await request(app)
      .post('/api/v1/jobs')
      .set(auth(token))
      .send({ companyId: mine._id, title: 'Data Analyst', description: 'Analyse supply data across 58 wilayas.' });

    const res = await request(app)
      .patch(`/api/v1/jobs/${job.body.data._id}`)
      .set(auth(token))
      .send({ experienceLevel: 'wizard' });
    expect(res.status).toBe(400);
  });
});
