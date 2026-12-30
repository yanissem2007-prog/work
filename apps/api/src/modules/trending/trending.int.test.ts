import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { PostModel } from '../posts/posts.model';
import { JobModel, ApplicationModel } from '../jobs/jobs.model';
import { CompanyModel } from '../jobs/company.model';
import { CommunityModel, MembershipModel } from '../communities/communities.model';

vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => false,
  openai: () => null
}));

const h = useTestApp();
const oid = () => new mongoose.Types.ObjectId();
const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000);

beforeEach(async () => {
  const { redis } = await import('../../config/redis');
  await redis.flushall();
});

async function seed() {
  const author = await h.user('tr1', { name: 'Imane Bouzid' });
  const authorId = author.id;

  await PostModel.create([
    {
      authorId,
      content: 'Shipping a Node.js + React stack at Yassir, hiring in Algiers!',
      stats: { likes: 20, comments: 5, reposts: 2 },
      createdAt: hoursAgo(2)
    },
    { authorId, content: 'Quiet morning in Oran.', stats: { likes: 1 }, createdAt: hoursAgo(1) },
    { authorId, content: 'Old viral post about Docker', stats: { likes: 500 }, createdAt: hoursAgo(72) },
    { authorId, content: 'Private musings about Kotlin', visibility: 'connections', stats: { likes: 99 } }
  ]);

  const owner = oid();
  const yassir = await CompanyModel.create({ slug: 'yassir', name: 'Yassir', ownerId: owner });
  const ooredoo = await CompanyModel.create({ slug: 'ooredoo', name: 'Ooredoo Algérie', ownerId: owner });
  const base = { recruiterId: owner, description: 'Build the future of mobility in Algeria.' };
  const hot = await JobModel.create({
    ...base,
    companyId: yassir._id,
    title: 'Backend Engineer',
    skills: ['Node.js', 'MongoDB'],
    viewsCount: 10
  });
  await JobModel.create({
    ...base,
    companyId: ooredoo._id,
    title: 'Frontend Engineer',
    skills: ['React', 'TypeScript'],
    viewsCount: 40
  });
  await JobModel.create({ ...base, companyId: ooredoo._id, title: 'Closed Role', skills: ['React'], status: 'closed' });
  for (let i = 0; i < 5; i++) {
    await ApplicationModel.create({ jobId: hot._id, userId: oid(), companyId: yassir._id });
  }

  const big = await CommunityModel.create({ slug: 'dz-devs', name: 'DZ Devs', ownerId: owner, membersCount: 5000 });
  const rising = await CommunityModel.create({
    slug: 'flutter-setif',
    name: 'Flutter Sétif',
    ownerId: owner,
    membersCount: 30
  });
  await CommunityModel.create({
    slug: 'secret',
    name: 'Secret',
    ownerId: owner,
    visibility: 'private',
    membersCount: 9000
  });
  for (let i = 0; i < 4; i++) await MembershipModel.create({ communityId: rising._id, userId: oid() });
  await MembershipModel.create({ communityId: big._id, userId: oid(), bannedAt: new Date() });

  return { hot, rising, big };
}

describe('GET /api/v1/trending', () => {
  it('composes posts, jobs, skills, technologies and communities', async () => {
    const { hot, rising } = await seed();
    const res = await request(h.app).get('/api/v1/trending');
    expect(res.status).toBe(200);
    const o = res.body.data;

    expect(o.posts.map((p: { content: string }) => p.content)).toEqual([
      'Shipping a Node.js + React stack at Yassir, hiring in Algiers!',
      'Quiet morning in Oran.'
    ]);
    expect(o.posts[0]).toMatchObject({ likes: 20, comments: 5, reposts: 2, author: { name: 'Imane Bouzid' } });
    expect(o.posts[0].score).toBeGreaterThan(o.posts[1].score);

    expect(o.jobs[0]).toMatchObject({ id: String(hot._id), applicantsLastDay: 5, company: { slug: 'yassir' } });
    expect(o.jobs.map((j: { title: string }) => j.title)).not.toContain('Closed Role');

    const react = o.skills.find((s: { skill: string }) => s.skill === 'react');
    expect(react).toMatchObject({ jobMentions: 2, postMentions: 1, score: 5 });
    const node = o.skills.find((s: { skill: string }) => s.skill === 'node.js');
    expect(node).toMatchObject({ jobMentions: 1, postMentions: 1 });
    expect(o.skills[0].score).toBeGreaterThanOrEqual(o.skills[o.skills.length - 1].score);

    expect(o.technologies[0]).toMatchObject({ tech: 'React', jobs: 2, posts: 1, score: 5 });
    expect(o.technologies).toHaveLength(10);

    expect(o.communities[0]).toMatchObject({ id: String(rising._id), newJoiners: 4 });
    expect(o.communities.map((c: { slug: string }) => c.slug)).not.toContain('secret');
  });

  it('serves the cached overview until forced and exposes each slice', async () => {
    await seed();
    const first = await request(h.app).get('/api/v1/trending');
    await PostModel.create({ authorId: oid(), content: 'Brand new React post', stats: { likes: 100 } });

    const cached = await request(h.app).get('/api/v1/trending/posts');
    expect(cached.body.data).toEqual(first.body.data.posts);

    for (const slice of ['jobs', 'skills', 'technologies', 'communities']) {
      const r = await request(h.app).get(`/api/v1/trending/${slice}`);
      expect(r.body.data).toEqual(first.body.data[slice]);
    }

    const { trendingService } = await import('./trending.service');
    const fresh = await trendingService.getOverview(true);
    expect(fresh.posts[0].content).toBe('Brand new React post');
  });

  it('recomputes when the cache holds garbage', async () => {
    const { redis } = await import('../../config/redis');
    await redis.set('trending:overview', '{not json', 'EX', 60);
    const res = await request(h.app).get('/api/v1/trending');
    expect(res.status).toBe(200);
    expect(res.body.data.posts).toEqual([]);
  });

  it('broadcasts over sockets and survives failures', async () => {
    const { setIO } = await import('../../sockets/registry');
    const { broadcastTrending, startTrendingLoop, stopTrendingLoop } = await import('./trending.routes');
    const { trendingService } = await import('./trending.service');
    const { logger } = await import('../../config/logger');
    const emit = vi.fn();
    setIO({ emit } as never);

    await broadcastTrending();
    expect(emit).toHaveBeenCalledWith('trending:update', expect.objectContaining({ posts: [] }));

    const spy = vi.spyOn(trendingService, 'getOverview').mockRejectedValueOnce(new Error('redis down'));
    const errSpy = vi.spyOn(logger, 'error');
    await broadcastTrending();
    expect(errSpy).toHaveBeenCalledWith(expect.any(Error), 'broadcastTrending failed');
    spy.mockRestore();
    errSpy.mockRestore();

    const intervalSpy = vi.spyOn(global, 'setInterval');
    spy.mockResolvedValue({} as never);
    startTrendingLoop();
    startTrendingLoop();
    expect(intervalSpy).toHaveBeenCalledTimes(1);
    stopTrendingLoop();
    stopTrendingLoop();
    intervalSpy.mockRestore();
    setIO(null as never);
  });
});
