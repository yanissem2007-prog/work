import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { JobModel } from '../jobs/jobs.model';
import { CompanyModel } from '../jobs/company.model';
import { CommunityModel } from '../communities/communities.model';
import { PostModel } from '../posts/posts.model';
import { EventModel } from '../events/events.model';
import { GigModel } from '../freelance/freelance.model';
import { UserModel } from '../auth/auth.model';

const ai = vi.hoisted(() => ({ enabled: false, create: vi.fn(), embed: vi.fn() }));
vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => ai.enabled,
  openai: () => (ai.enabled ? { chat: { completions: { create: ai.create } }, embeddings: { create: ai.embed } } : null)
}));

const h = useTestApp();
const oid = () => new mongoose.Types.ObjectId();

afterEach(() => {
  ai.enabled = false;
  ai.create.mockReset();
  ai.embed.mockReset();
});

async function seed() {
  const owner = oid();
  const sonatrach = await CompanyModel.create({
    slug: 'sonatrach',
    name: 'Sonatrach',
    ownerId: owner,
    industry: 'Energy',
    logo: 'https://cdn.example/sonatrach.png'
  });
  await CompanyModel.create({ slug: 'flutterwave-dz', name: 'Flutter Labs DZ', ownerId: owner });
  const base = { companyId: sonatrach._id, recruiterId: owner, description: 'Hassi Messaoud field apps.' };
  await JobModel.create([
    { ...base, title: 'Senior Flutter Developer', skills: ['Dart'], remote: true },
    { ...base, title: 'Mobile Engineer', skills: ['Flutter', 'Kotlin'] },
    { ...base, title: 'Flutter Intern (closed)', status: 'closed' }
  ]);
  const user = await h.user('se1', { name: 'Walid Flutter' });
  await UserModel.updateOne({ _id: user.id }, { $set: { headline: 'Mobile dev in Blida' } });
  await CommunityModel.create([
    { slug: 'flutter-algeria', name: 'Flutter Algeria', ownerId: owner, membersCount: 1200, accent: '#02569B' },
    { slug: 'flutter-private', name: 'Flutter Private', ownerId: owner, visibility: 'private' }
  ]);
  await PostModel.create([
    { authorId: owner, content: 'Flutter 4 is out — who is upgrading in Algiers?', stats: { likes: 3 } },
    { authorId: owner, content: 'Hidden Flutter post', deletedAt: new Date() }
  ]);
  const hour = 3_600_000;
  await EventModel.create([
    {
      slug: 'flutter-day-oran',
      title: 'Flutter Day Oran',
      type: 'meetup',
      hostType: 'user',
      hostId: owner,
      hostRef: 'User',
      createdBy: owner,
      startsAt: new Date(Date.now() + 24 * hour),
      endsAt: new Date(Date.now() + 30 * hour)
    },
    {
      slug: 'flutter-past',
      title: 'Flutter Past',
      type: 'meetup',
      hostType: 'user',
      hostId: owner,
      hostRef: 'User',
      createdBy: owner,
      startsAt: new Date(Date.now() - 30 * hour),
      endsAt: new Date(Date.now() - 24 * hour)
    }
  ]);
  await GigModel.create({
    sellerId: owner,
    title: 'Flutter app MVP in 2 weeks',
    slug: 'flutter-app-mvp',
    category: 'development',
    description: 'From Figma to Play Store.',
    status: 'published',
    priceFrom: 300,
    deliveryFastest: 14
  });
  return { user };
}

describe('GET /api/v1/search', () => {
  it('returns empty groups for too-short queries', async () => {
    const res = await request(h.app).get('/api/v1/search?q=f');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(0);
    expect(Object.keys(res.body.data.groups).sort()).toEqual(
      ['communities', 'companies', 'events', 'gigs', 'jobs', 'posts', 'users'].sort()
    );
  });

  it('searches every type, ranks title hits first and hides closed/private/past/deleted items', async () => {
    const { user } = await seed();
    const res = await request(h.app).get('/api/v1/search?q=flutter');
    expect(res.status).toBe(200);
    const g = res.body.data.groups;

    expect(g.jobs).toHaveLength(2);
    const senior = g.jobs.find((j: { title: string }) => j.title === 'Senior Flutter Developer');
    const mobile = g.jobs.find((j: { title: string }) => j.title === 'Mobile Engineer');
    const titleBonus = (hit: { score: number }) => hit.score - (6 - g.jobs.indexOf(hit));
    expect(titleBonus(senior)).toBe(3);
    expect(titleBonus(mobile)).toBe(0);
    expect(senior).toMatchObject({
      subtitle: 'Sonatrach',
      image: 'https://cdn.example/sonatrach.png',
      meta: { remote: true }
    });

    expect(g.users).toEqual([
      expect.objectContaining({
        id: user.id,
        title: 'Walid Flutter',
        subtitle: 'Mobile dev in Blida',
        href: '/profile/amine_se1'
      })
    ]);
    expect(g.companies.map((c: { href: string }) => c.href)).toEqual(['/companies/flutterwave-dz']);
    expect(g.communities).toEqual([
      expect.objectContaining({ title: 'Flutter Algeria', subtitle: '1,200 members', meta: { accent: '#02569B' } })
    ]);
    expect(g.posts).toHaveLength(1);
    expect(g.posts[0].subtitle).toBe('3 likes · 0 comments');
    expect(g.events.map((e: { href: string }) => e.href)).toEqual(['/events/flutter-day-oran']);
    expect(g.gigs[0]).toMatchObject({ subtitle: 'From $300 · 14d', href: '/freelance/gig/flutter-app-mvp' });
    expect(res.body.data.total).toBe(8);
  });

  it('restricts to the requested types and ignores unknown ones', async () => {
    await seed();
    const res = await request(h.app).get('/api/v1/search?q=flutter&types=gigs,events,bogus');
    const g = res.body.data.groups;
    expect(g.gigs).toHaveLength(1);
    expect(g.events).toHaveLength(1);
    expect(g.jobs).toEqual([]);
    expect(res.body.data.total).toBe(2);
  });

  it('treats regex characters in the query literally', async () => {
    await seed();
    const res = await request(h.app).get('/api/v1/search?q=' + encodeURIComponent('.*'));
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(0);
  });

  it('runs the vector rerank when AI is enabled and tolerates embedding failures', async () => {
    await seed();
    ai.enabled = true;
    ai.embed.mockResolvedValueOnce({ data: [{ embedding: [0.1, 0.2] }] });
    const ok = await request(h.app).get('/api/v1/search?q=senior%20flutter&types=jobs,posts');
    expect(ok.status).toBe(200);
    expect(ok.body.data.groups.jobs[0].title).toBe('Senior Flutter Developer');
    expect(ai.embed).toHaveBeenCalledWith(expect.objectContaining({ input: 'senior flutter' }));

    ai.embed.mockRejectedValueOnce(new Error('quota'));
    const degraded = await request(h.app).get('/api/v1/search?q=senior%20flutter&types=jobs');
    expect(degraded.status).toBe(200);
    expect(degraded.body.data.groups.jobs).toHaveLength(1);
  });
});

describe('GET /api/v1/search/autocomplete', () => {
  it('returns default suggestions for an empty query', async () => {
    const res = await request(h.app).get('/api/v1/search/autocomplete');
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data.every((s: { type: string }) => s.type === 'query')).toBe(true);
  });

  it('matches prefixes across users, jobs, companies and communities', async () => {
    await seed();
    const res = await request(h.app).get('/api/v1/search/autocomplete?q=flu');
    const types = res.body.data.map((s: { type: string }) => s.type);
    expect(types).toEqual(['companies', 'communities', 'query']);
    expect(res.body.data.at(-1)).toEqual({ type: 'query', label: 'Search for "flu"', href: '/search?q=flu' });

    const sen = await request(h.app).get('/api/v1/search/autocomplete?q=Sen');
    expect(sen.body.data[0]).toMatchObject({ type: 'jobs', label: 'Senior Flutter Developer' });

    const walid = await request(h.app).get('/api/v1/search/autocomplete?q=walid');
    expect(walid.body.data[0]).toMatchObject({ type: 'users', hint: '@amine_se1' });
  });
});

describe('POST /api/v1/search/ai', () => {
  it('validates the query', async () => {
    const res = await request(h.app).post('/api/v1/search/ai').send({ q: 'x' });
    expect(res.status).toBe(400);
  });

  it('runs a plain search without AI', async () => {
    await seed();
    const res = await request(h.app).post('/api/v1/search/ai').send({ q: 'flutter jobs in Algiers' });
    expect(res.status).toBe(200);
    expect(res.body.data.intent).toBeUndefined();
    expect(res.body.data.q).toBe('flutter jobs in Algiers');
  });

  it('uses the model intent to rewrite the query', async () => {
    await seed();
    ai.enabled = true;
    ai.embed.mockResolvedValue({ data: [{ embedding: [1] }] });
    ai.create.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              primaryType: 'jobs',
              filters: { remote: true, skills: ['Flutter'] },
              rewrittenQuery: 'Flutter'
            })
          }
        }
      ]
    });
    const res = await request(h.app).post('/api/v1/search/ai').send({ q: 'remote flutter jobs please' });
    expect(res.body.data.intent).toEqual({
      primaryType: 'jobs',
      filters: { remote: true, skills: ['Flutter'] },
      rewrittenQuery: 'Flutter'
    });
    expect(res.body.data.q).toBe('Flutter');
    expect(res.body.data.groups.jobs.length).toBeGreaterThan(0);
  });

  it('falls back to the raw query when the model output is invalid', async () => {
    ai.enabled = true;
    ai.create.mockResolvedValueOnce({ choices: [{ message: { content: '{"primaryType":"aliens"}' } }] });
    const res = await request(h.app).post('/api/v1/search/ai').send({ q: 'something very specific' });
    expect(res.status).toBe(200);
    expect(res.body.data.intent).toBeUndefined();
    expect(res.body.data.q).toBe('something very specific');
  });
});
