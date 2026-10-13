import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.RESEND_API_KEY = '';
  process.env.OPENAI_API_KEY = '';
  process.env.USE_VECTOR_SEARCH = 'false';
});

import { useTestApp } from '../../test/harness';
import { redis } from '../../config/redis';
import { UserModel } from '../auth/auth.model';
import { PostModel } from '../posts/posts.model';
import { FollowModel } from '../posts/interactions.model';
import { CommunityModel, MembershipModel } from '../communities/communities.model';
import { JobModel } from '../jobs/jobs.model';
import { CompanyModel } from '../jobs/company.model';
import { matchService } from '../match/match.service';
import { trendingService } from '../trending/trending.service';
import { buildHomeFeed, type HomeItem } from './home.service';

const h = useTestApp();

afterEach(async () => {
  vi.restoreAllMocks();
  await redis.flushall();
});

let seq = 0;
async function person(name: string, extra: Record<string, unknown> = {}) {
  seq++;
  return UserModel.create({
    email: `p${seq}@work.dz`,
    handle: `p_${seq}`,
    name,
    status: 'active',
    ...extra
  });
}

async function me(skills: string[] = []) {
  const u = await h.user(`home${++seq}`);
  if (skills.length) await UserModel.updateOne({ _id: u.id }, { $set: { skills } });
  return u;
}

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

/** Insert `n` public posts by `authorId`, newest first, starting `offset` minutes ago. */
async function posts(authorId: unknown, n: number, offset = 0, extra: Record<string, unknown> = {}) {
  const docs = Array.from({ length: n }, (_, i) => ({
    authorId,
    content: `Post ${offset + i} depuis Alger`,
    createdAt: minutesAgo(offset + i),
    ...extra
  }));
  return PostModel.insertMany(docs);
}

async function openJob(skills: string[]) {
  const recruiter = await person('Recruteur Ooredoo');
  const company = await CompanyModel.create({
    slug: `ooredoo-${seq}`,
    name: 'Ooredoo Algérie',
    ownerId: recruiter._id
  });
  return JobModel.create({
    companyId: company._id,
    recruiterId: recruiter._id,
    title: 'Développeur Frontend',
    description: 'Poste à Alger',
    skills
  });
}

type PostItem = Extract<HomeItem, { kind: 'post' }>;
const kinds = (items: HomeItem[]) => items.map((i) => i.kind);

describe('GET /home/feed', () => {
  it('requires authentication', async () => {
    expect((await request(h.app).get('/api/v1/home/feed')).status).toBe(401);
  });

  it('returns an empty feed for a brand new platform', async () => {
    const u = await me();
    const res = await request(h.app).get('/api/v1/home/feed').set(h.auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('paginates posts with a createdAt cursor and only adds recommendations on the first page', async () => {
    const u = await me();
    const author = await person('Riad Mahrez');
    await posts(author._id, 20);

    const first = await request(h.app).get('/api/v1/home/feed').set(h.auth(u.token));
    const firstPosts = first.body.data.filter((i: HomeItem) => i.kind === 'post');
    expect(firstPosts).toHaveLength(14);
    expect(first.body.meta.cursor).toBe(firstPosts[13].data.createdAt);

    const second = await request(h.app)
      .get(`/api/v1/home/feed?cursor=${encodeURIComponent(first.body.meta.cursor)}`)
      .set(h.auth(u.token));
    expect(kinds(second.body.data)).toEqual(Array(6).fill('post'));
    expect(second.body.meta?.cursor).toBeUndefined();
    const seen = new Set(firstPosts.map((p: PostItem) => p.data.id));
    expect(second.body.data.every((p: PostItem) => !seen.has(p.data.id))).toBe(true);
  });
});

describe('buildHomeFeed', () => {
  it('blends followed, community and interest posts and boosts their scores', async () => {
    const u = await me(['React']);
    const followed = await person('Sofiane Feghouli');
    const stranger = await person('Yasmine Amari');
    await FollowModel.create({ followerId: u.id, followingId: followed._id });
    const community = await CommunityModel.create({ slug: 'dz-devs', name: 'DZ Devs', ownerId: stranger._id });
    await MembershipModel.create({ communityId: community._id, userId: u.id });

    const [fromFollowed] = await posts(followed._id, 1, 0);
    const [inCommunity] = await posts(stranger._id, 1, 1, { communityId: community._id });
    const [tagged] = await posts(stranger._id, 1, 2, { tags: ['React'] });
    await posts(stranger._id, 1, 3, { deletedAt: new Date() });
    await posts(stranger._id, 1, 4, { visibility: 'connections' });
    const [filler] = await posts(stranger._id, 1, 5);

    const feed = await buildHomeFeed(u.id);
    const postItems = feed.items.filter((i) => i.kind === 'post');
    expect(postItems.map((p) => p.data.id)).toEqual(
      [fromFollowed, inCommunity, tagged, filler].map((p) => String(p._id))
    );

    const score = (id: unknown) => postItems.find((p) => p.data.id === String(id))!.score;
    expect(score(fromFollowed._id)).toBeGreaterThanOrEqual(5);
    expect(score(tagged._id)).toBeGreaterThanOrEqual(3);
    expect(score(filler._id)).toBeLessThan(1);
    expect(feed.cursor).toBeUndefined();
  });

  it('interleaves people, communities, a course and job matches between posts', async () => {
    const u = await me(['React']);
    const friend = await person('Ismaël Bennacer');
    const fof = await person('Houssem Aouar');
    await FollowModel.create([
      { followerId: u.id, followingId: friend._id },
      { followerId: friend._id, followingId: fof._id },
      { followerId: friend._id, followingId: u.id }
    ]);
    await CommunityModel.create({ slug: 'oran-js', name: 'Oran JS', ownerId: friend._id, membersCount: 40 });
    await openJob(['React', 'Docker']);
    await openJob(['React', 'Docker']);
    await posts(friend._id, 12);

    const feed = await buildHomeFeed(u.id);
    const k = kinds(feed.items);
    expect(k.indexOf('people')).toBe(3);
    expect(k.indexOf('communities')).toBeGreaterThan(k.indexOf('people'));
    expect(k).toContain('course');
    expect(k).toContain('job');

    const people = feed.items.find((i) => i.kind === 'people')!;
    expect(people.data.users.map((x: { name: string }) => x.name)).toEqual(['Houssem Aouar']);

    const communities = feed.items.find((i) => i.kind === 'communities')!;
    expect(communities.data.communities[0].name).toBe('Oran JS');

    const course = feed.items.find((i) => i.kind === 'course')!;
    expect(course.data).toMatchObject({
      title: 'Master Docker in 4 weeks',
      skills: ['docker'],
      provider: 'WORK Learn',
      url: `/roadmap?prefill=${encodeURIComponent('I want to learn docker')}`
    });
    expect(course.data.description).toContain('2 active job posts mention docker');
  });

  it('suggests active users with shared skills when the user follows nobody', async () => {
    const u = await me(['Flutter']);
    await person('Nabil Fekir', { skills: ['flutter'], loginCount: 9 });
    await person('Inactive', { skills: ['flutter'], status: 'pending' });
    await person('Other stack', { skills: ['php'] });
    await posts((await person('Author')).id, 4);

    const feed = await buildHomeFeed(u.id);
    const people = feed.items.find((i) => i.kind === 'people')!;
    expect(people.data.users.map((x: { name: string }) => x.name)).toEqual(['Nabil Fekir']);
  });

  it('falls back to popular public communities when trending has nothing new', async () => {
    const u = await me();
    const owner = await person('Owner');
    await CommunityModel.create([
      { slug: 'small', name: 'Petite', ownerId: owner._id, membersCount: 3 },
      { slug: 'big', name: 'Grande', ownerId: owner._id, membersCount: 300 },
      { slug: 'secret', name: 'Secrète', ownerId: owner._id, visibility: 'private', membersCount: 999 }
    ]);
    vi.spyOn(trendingService, 'getOverview').mockResolvedValue({ communities: [] } as never);
    await posts(owner._id, 8);

    const feed = await buildHomeFeed(u.id);
    const communities = feed.items.find((i) => i.kind === 'communities')!;
    expect(communities.data.communities.map((c: { name: string }) => c.name)).toEqual(['Grande', 'Petite']);
    expect(communities.data.communities[0]).toMatchObject({ slug: 'big', membersCount: 300, newJoiners: 0 });
  });

  it('skips communities the user already joined', async () => {
    const u = await me();
    const owner = await person('Owner');
    const joined = await CommunityModel.create({ slug: 'joined', name: 'Déjà membre', ownerId: owner._id });
    await MembershipModel.create({ communityId: joined._id, userId: u.id });
    await posts(owner._id, 8);

    const feed = await buildHomeFeed(u.id);
    expect(kinds(feed.items)).not.toContain('communities');
  });

  it('still serves posts when job matching fails', async () => {
    const u = await me();
    vi.spyOn(matchService, 'topForUser').mockRejectedValue(new Error('match index down'));
    await posts((await person('Author')).id, 3);
    const feed = await buildHomeFeed(u.id);
    expect(kinds(feed.items).filter((x) => x === 'post')).toHaveLength(3);
    expect(kinds(feed.items)).not.toContain('job');
  });

  it('appends job matches after a short page and offers no course when every hot skill is known', async () => {
    const u = await me(['react']);
    await openJob(['React']);
    await posts((await person('Author')).id, 2);

    const feed = await buildHomeFeed(u.id);
    expect(kinds(feed.items)).toEqual(['post', 'post', 'job']);
    const jobItem = feed.items[2];
    if (jobItem.kind !== 'job') throw new Error(`expected a job item, got ${jobItem.kind}`);
    expect(jobItem.data.jobId ?? jobItem.data.job?._id ?? jobItem.data).toBeTruthy();
  });

  it('ignores the user themselves and unknown ids safely', async () => {
    const feed = await buildHomeFeed(new mongoose.Types.ObjectId().toString());
    expect(feed.items).toEqual([]);
  });
});
