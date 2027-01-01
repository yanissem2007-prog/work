import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const ai = vi.hoisted(() => ({
  enabled: false,
  embed: vi.fn(),
  chat: vi.fn()
}));

vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => ai.enabled,
  openai: () => ({ embeddings: { create: ai.embed }, chat: { completions: { create: ai.chat } } })
}));

const h = useTestApp();

afterEach(() => {
  ai.enabled = false;
  ai.embed.mockReset();
  ai.chat.mockReset();
});

const DAY = 86_400_000;

async function seedJobs() {
  const r = await h.user('rec', { role: 'recruiter', companyName: 'Yassir' });
  const c = await request(h.app)
    .post('/api/v1/companies')
    .set(h.auth(r.token))
    .send({ slug: 'yassir', name: 'Yassir' });
  const post = async (extra: Record<string, unknown>) => {
    const res = await request(h.app)
      .post('/api/v1/jobs')
      .set(h.auth(r.token))
      .send({
        companyId: c.body.data._id,
        title: 'Engineer',
        description: 'Ship features to riders and drivers in Algiers.',
        ...extra
      });
    expect(res.status).toBe(201);
    return res.body.data._id as string;
  };
  const react = await post({ title: 'React Engineer', skills: ['React', 'TypeScript'], remote: true });
  const go = await post({ title: 'Go Engineer', skills: ['Go', 'Kafka'], location: 'Oran' });
  const php = await post({ title: 'PHP Engineer', skills: ['PHP'], location: 'Alger Centre' });
  return { react, go, php };
}

async function talent(n: string, skills: string[], location?: string) {
  const u = await h.user(n);
  await request(h.app).patch('/api/v1/users/me').set(h.auth(u.token)).send({ skills, location });
  return u;
}

describe('GET /api/v1/match/for-me', () => {
  it('requires a token', async () => {
    expect((await request(h.app).get('/api/v1/match/for-me')).status).toBe(401);
  });

  it('ranks skill-matching jobs first and hydrates the job and company', async () => {
    const jobs = await seedJobs();
    const u = await talent('t1', ['react', 'typescript']);

    const res = await request(h.app).get('/api/v1/match/for-me').set(h.auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const [top] = res.body.data;
    expect(top.jobId).toBe(jobs.react);
    expect(top.matchedSkills).toEqual(['react', 'typescript']);
    expect(top.missingSkills).toEqual([]);
    expect(top.reasons).toEqual(
      expect.arrayContaining([{ code: 'skills', matched: 2, total: 2 }, { code: 'remote' }, { code: 'recent' }])
    );
    expect(top.job.company.slug).toBe('yassir');
    expect(top.aiExplanation).toBeUndefined();
  });

  it('falls back to recent open jobs when the user has no skills, honouring the limit', async () => {
    await seedJobs();
    const u = await h.user('t2');
    const res = await request(h.app).get('/api/v1/match/for-me?limit=2').set(h.auth(u.token));
    expect(res.body.data).toHaveLength(2);
  });

  it('blends vector similarity and AI explanations when AI is on', async () => {
    const jobs = await seedJobs();
    const u = await talent('t3', ['go', 'php']);
    ai.enabled = true;
    ai.embed.mockImplementation(async ({ input }: { input: string }) => ({
      data: [{ embedding: input.includes('PHP') ? [0, 1] : [1, 0] }]
    }));
    ai.chat.mockResolvedValue({
      choices: [
        { message: { content: JSON.stringify({ explanations: { [jobs.go]: 'Your Go fits their backend.' } }) } }
      ]
    });

    const res = await request(h.app).get('/api/v1/match/for-me').set(h.auth(u.token));
    expect(res.status).toBe(200);
    const byId = new Map(res.body.data.map((r: any) => [r.jobId, r]));
    expect((byId.get(jobs.go) as any).aiExplanation).toBe('Your Go fits their backend.');
    expect(ai.chat).toHaveBeenCalledOnce();

    const { JobModel } = await import('../jobs/jobs.model');
    const stored = await JobModel.findById(jobs.go).select('+embedding').lean();
    expect(stored?.embedding).toEqual([1, 0]);
  });

  it('still answers when the AI calls fail', async () => {
    const jobs = await seedJobs();
    const u = await talent('t4', ['react']);
    ai.enabled = true;
    ai.embed.mockRejectedValue(new Error('quota'));
    ai.chat.mockRejectedValue(new Error('quota'));

    const res = await request(h.app).get('/api/v1/match/for-me').set(h.auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.data[0].jobId).toBe(jobs.react);
    expect(res.body.data[0].aiExplanation).toBeUndefined();
  });
});

describe('GET /api/v1/match/job/:id', () => {
  it('scores a single job, returns null for an unknown one and 400 for a malformed id', async () => {
    const jobs = await seedJobs();
    const u = await talent('s1', ['go'], 'Oran');

    const res = await request(h.app).get(`/api/v1/match/job/${jobs.go}`).set(h.auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.data.matchedSkills).toEqual(['go']);
    expect(res.body.data.missingSkills).toEqual(['kafka']);
    expect(res.body.data.breakdown.location).toBe(100);

    const unknown = await request(h.app).get(`/api/v1/match/job/${new mongoose.Types.ObjectId()}`).set(h.auth(u.token));
    expect(unknown.status).toBe(200);
    expect(unknown.body.data).toBeNull();

    expect((await request(h.app).get('/api/v1/match/job/zzz').set(h.auth(u.token))).status).toBe(400);
  });

  it('uses past applications as an interest signal', async () => {
    const jobs = await seedJobs();
    const u = await talent('s2', []);
    await request(h.app).post(`/api/v1/jobs/${jobs.react}/apply`).set(h.auth(u.token)).send({});

    const res = await request(h.app).get(`/api/v1/match/job/${jobs.react}`).set(h.auth(u.token));
    expect(res.body.data.breakdown.interests).toBe(50);
    expect(res.body.data.reasons).toContainEqual({ code: 'interests' });
  });
});

describe('POST /api/v1/match/batch', () => {
  it('scores the requested jobs and validates the batch size', async () => {
    const jobs = await seedJobs();
    const u = await talent('b1', ['php']);

    const res = await request(h.app)
      .post('/api/v1/match/batch')
      .set(h.auth(u.token))
      .send({ jobIds: [jobs.php, jobs.go] });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    const php = res.body.data.find((r: any) => r.jobId === jobs.php);
    expect(php.breakdown.skills).toBe(75);

    const tooMany = Array.from({ length: 41 }, () => String(new mongoose.Types.ObjectId()));
    expect(
      (await request(h.app).post('/api/v1/match/batch').set(h.auth(u.token)).send({ jobIds: tooMany })).status
    ).toBe(400);
    expect((await request(h.app).post('/api/v1/match/batch').set(h.auth(u.token)).send({})).status).toBe(400);
  });
});

describe('matchService', () => {
  const ctx = (extra: Record<string, unknown> = {}) => ({
    skills: new Set<string>(),
    desiredLevel: 'mid',
    prefersRemote: false,
    interestSkills: new Set<string>(),
    ...extra
  });
  const job = (extra: Record<string, unknown> = {}) =>
    ({
      _id: new mongoose.Types.ObjectId(),
      skills: [],
      experienceLevel: 'mid',
      remote: false,
      createdAt: new Date(),
      ...extra
    }) as any;

  it('scores location by distance from home: remote 100, same wilaya 100, then less with each kilometre', async () => {
    const { matchService } = await import('./match.service');
    expect(matchService.score(ctx(), job({ remote: true })).breakdown.location).toBe(100);
    const fromOran = (location: string) => matchService.score(ctx({ location: 'Oran' }), job({ location }));
    expect(fromOran('Oran, Algérie')).toMatchObject({ distanceKm: 0, breakdown: { location: 100 } });
    expect(fromOran('Mostaganem').breakdown.location).toBeGreaterThan(85);
    expect(fromOran('Alger')).toMatchObject({ distanceKm: 351, breakdown: { location: 42 } });
    expect(fromOran('Tamanrasset').breakdown.location).toBe(20);
    expect(matchService.score(ctx({ wilaya: '31' }), job({ location: 'Oran' })).breakdown.location).toBe(100);
    expect(matchService.score(ctx(), job({ location: 'Constantine' })).breakdown.location).toBe(70);
  });

  it('recognises a skill under another name or language', async () => {
    const { matchService } = await import('./match.service');
    const r = matchService.score(
      ctx({ skills: new Set(['javascript', 'accounting']) }),
      job({ skills: ['JS', 'Comptabilité', 'SQL'] })
    );
    expect(r.matchedSkills).toEqual(['js', 'comptabilité']);
    expect(r.missingSkills).toEqual(['sql']);
  });

  it('follows what the member looks for: remote work, other wilayas, pay', async () => {
    const { matchService } = await import('./match.service');
    const wantsRemote = ctx({ prefersRemote: true, wilaya: '16' });
    const here = job({ location: 'Alger' });
    expect(matchService.score(wantsRemote, here).breakdown.location).toBe(40);
    expect(matchService.score(wantsRemote, { ...here, hybrid: true }).breakdown.location).toBe(75);
    expect(matchService.score(wantsRemote, job({ remote: true })).breakdown.location).toBe(100);

    const wouldMove = ctx({ wilaya: '16', preferredWilayas: ['31'] });
    expect(matchService.score(wouldMove, job({ location: 'Oran' })).breakdown.location).toBe(100);

    const paid = (extra: Record<string, unknown>) => matchService.score(ctx({ salaryMin: 90_000 }), job(extra));
    expect(paid({ salaryMin: 50_000, salaryMax: 70_000 }).reasons).toContainEqual({
      code: 'salaryBelow',
      expected: 90_000
    });
    expect(paid({}).match).toBe(paid({ salaryMax: 70_000 }).match);
  });

  it('penalises experience distance and stale postings', async () => {
    const { matchService } = await import('./match.service');
    expect(
      matchService.score(ctx({ desiredLevel: 'entry' }), job({ experienceLevel: 'principal' })).breakdown.experience
    ).toBe(28);
    expect(matchService.score(ctx(), job({ createdAt: new Date(Date.now() - 52 * DAY) })).breakdown.recency).toBe(50);
    expect(matchService.score(ctx(), job({ createdAt: new Date(Date.now() - 200 * DAY) })).breakdown.recency).toBe(0);
  });

  it('infers the desired level from total experience', async () => {
    const { matchService } = await import('./match.service');
    const { ProfileModel } = await import('../users/profile.model');
    const now = Date.now();
    const cases: Array<[Array<Record<string, unknown>>, string]> = [
      [[{ start: new Date(now - 6 * 30 * DAY), current: true }], 'entry'],
      [[{ start: new Date(now - 24 * 30 * DAY), end: new Date(now) }], 'mid'],
      [[{ start: new Date(now - 60 * 30 * DAY), current: true }, { company: 'No dates' }], 'senior'],
      [[{ start: new Date(now - 120 * 30 * DAY), current: true }], 'staff'],
      // Two jobs at the same time are two years, not four.
      [
        [
          { start: new Date(now - 24 * 30 * DAY), current: true },
          { start: new Date(now - 24 * 30 * DAY), current: true }
        ],
        'mid'
      ]
    ];
    for (const [experience, level] of cases) {
      const userId = new mongoose.Types.ObjectId();
      await ProfileModel.create({ userId, experience });
      const c = await matchService.buildContextForUser(String(userId));
      expect(c.desiredLevel).toBe(level);
    }
    const none = await matchService.buildContextForUser(String(new mongoose.Types.ObjectId()));
    expect(none.desiredLevel).toBe('mid');
  });

  it('skips explanation when AI is off or there is nothing to explain', async () => {
    const { matchService } = await import('./match.service');
    expect(await matchService.explainTopWithAI('x', [])).toEqual([]);
    expect(ai.chat).not.toHaveBeenCalled();
  });
});

describe('vector helpers', () => {
  it('computes and caches a job embedding once', async () => {
    const jobs = await seedJobs();
    const { ensureJobEmbedding, computeUserEmbedding } = await import('./vector');
    ai.enabled = true;
    ai.embed.mockResolvedValue({ data: [{ embedding: [0.6, 0.8] }] });

    expect(await ensureJobEmbedding(jobs.react)).toEqual([0.6, 0.8]);
    expect(await ensureJobEmbedding(jobs.react)).toEqual([0.6, 0.8]);
    expect(ai.embed).toHaveBeenCalledTimes(1);

    expect(await ensureJobEmbedding(String(new mongoose.Types.ObjectId()))).toBeNull();
    expect(await computeUserEmbedding(String(new mongoose.Types.ObjectId()))).toBeNull();
  });

  it('returns an empty map when vector search breaks', async () => {
    const { vectorRerank } = await import('./vector');
    const u = await talent('v1', ['go']);
    ai.enabled = true;
    ai.embed.mockResolvedValue({ data: [{ embedding: [1, 0] }] });
    const out = await vectorRerank(u.id, ['not-an-id']);
    expect(out.size).toBe(0);
  });
});
