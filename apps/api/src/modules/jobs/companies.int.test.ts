import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();

async function company(n: string, slug: string, extra: Record<string, unknown> = {}) {
  const r = await h.user(n, { role: 'recruiter', companyName: 'Yassir' });
  const res = await request(h.app)
    .post('/api/v1/companies')
    .set(h.auth(r.token))
    .send({ slug, name: slug.toUpperCase(), ...extra });
  expect(res.status).toBe(201);
  return { ...r, company: res.body.data as { _id: string; slug: string } };
}

const review = (extra: Record<string, unknown> = {}) => ({
  rating: 4,
  breakdown: { culture: 4, comp: 3, worklife: 5, management: 4, growth: 4 },
  title: 'Great team in Bab Ezzouar',
  employmentStatus: 'current',
  ...extra
});

describe('companies', () => {
  it('creates a company and rejects duplicate slugs and bad input', async () => {
    const { token } = await company('c1', 'yassir', { size: '501-1k', foundedYear: 2017 });

    const dup = await request(h.app)
      .post('/api/v1/companies')
      .set(h.auth(token))
      .send({ slug: 'yassir', name: 'Yassir' });
    expect(dup.status).toBe(409);

    const bad = await request(h.app)
      .post('/api/v1/companies')
      .set(h.auth(token))
      .send({ slug: 'Bad Slug!', name: 'X' });
    expect(bad.status).toBe(400);
  });

  it('forbids students and anonymous callers from creating companies', async () => {
    const s = await h.user('c2');
    expect((await request(h.app).post('/api/v1/companies').set(h.auth(s.token)).send({})).status).toBe(403);
    expect((await request(h.app).post('/api/v1/companies').send({})).status).toBe(401);
  });

  it('lists companies, searches and shows my companies', async () => {
    const { CompanyModel } = await import('./company.model');
    await CompanyModel.init();
    const a = await company('c3', 'djezzy', { description: 'Leading mobile operator' });
    await company('c4', 'cevital', { description: 'Agri-food group from Béjaïa' });

    const all = await request(h.app).get('/api/v1/companies');
    expect(all.body.data).toHaveLength(2);

    const found = await request(h.app).get('/api/v1/companies?q=operator');
    expect(found.body.data.map((c: any) => c.slug)).toEqual(['djezzy']);

    const mine = await request(h.app).get('/api/v1/companies/mine').set(h.auth(a.token));
    expect(mine.body.data.map((c: any) => c.slug)).toEqual(['djezzy']);
  });

  it('404s on an unknown slug and only lets the owner edit', async () => {
    const owner = await company('c5', 'mobilis');
    const other = await h.user('c6', { role: 'recruiter', companyName: 'Djezzy' });

    expect((await request(h.app).get('/api/v1/companies/nope')).status).toBe(404);
    const hijack = await request(h.app)
      .patch('/api/v1/companies/mobilis')
      .set(h.auth(other.token))
      .send({ description: 'Hijacked' });
    expect(hijack.status).toBe(404);

    const ok = await request(h.app)
      .patch('/api/v1/companies/mobilis')
      .set(h.auth(owner.token))
      .send({ location: 'Alger', slug: 'renamed' });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ location: 'Alger', slug: 'mobilis' });
  });

  it('toggles a follow and keeps the counter in sync', async () => {
    await company('c7', 'ooredoo');
    const s = await h.user('c8', { name: 'Sara Benali' });

    const f1 = await request(h.app).post('/api/v1/companies/ooredoo/follow').set(h.auth(s.token));
    expect(f1.body.data).toEqual({ following: true });
    expect((await request(h.app).get('/api/v1/companies/ooredoo')).body.data.followersCount).toBe(1);

    const f2 = await request(h.app).post('/api/v1/companies/ooredoo/follow').set(h.auth(s.token));
    expect(f2.body.data).toEqual({ following: false });
    expect((await request(h.app).get('/api/v1/companies/ooredoo')).body.data.followersCount).toBe(0);

    expect((await request(h.app).post('/api/v1/companies/nope/follow').set(h.auth(s.token))).status).toBe(404);
  });
});

describe('company reviews', () => {
  it('creates one review per user (upsert), hides anonymous authors and filters/sorts', async () => {
    const { company: c } = await company('r1', 'yassir');
    const amine = await h.user('r2');
    const sara = await h.user('r3', { name: 'Sara Haddad' });

    const unauth = await request(h.app).post('/api/v1/companies/yassir/reviews').send(review());
    expect(unauth.status).toBe(401);

    const invalid = await request(h.app)
      .post('/api/v1/companies/yassir/reviews')
      .set(h.auth(amine.token))
      .send(review({ rating: 9 }));
    expect(invalid.status).toBe(400);

    const first = await request(h.app).post('/api/v1/companies/yassir/reviews').set(h.auth(amine.token)).send(review());
    expect(first.status).toBe(201);
    const edited = await request(h.app)
      .post('/api/v1/companies/yassir/reviews')
      .set(h.auth(amine.token))
      .send(review({ rating: 5, title: 'Even better after a year' }));
    expect(edited.body.data._id).toBe(first.body.data._id);

    await request(h.app)
      .post(`/api/v1/companies/${c._id}/reviews`)
      .set(h.auth(sara.token))
      .send(review({ rating: 2, anonymous: true, employmentStatus: 'former', recommend: false }));

    const list = await request(h.app).get('/api/v1/companies/yassir/reviews');
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);
    const anon = list.body.data.find((r: any) => r.anonymous);
    expect(anon.author).toBeNull();
    expect(anon.helpfulBy).toBeUndefined();
    const named = list.body.data.find((r: any) => !r.anonymous);
    expect(named.author.handle).toBe('amine_r2');

    const low = await request(h.app).get('/api/v1/companies/yassir/reviews?sort=low');
    expect(low.body.data.map((r: any) => r.rating)).toEqual([2, 5]);
    const high = await request(h.app).get('/api/v1/companies/yassir/reviews?sort=high');
    expect(high.body.data.map((r: any) => r.rating)).toEqual([5, 2]);
    const top = await request(h.app).get('/api/v1/companies/yassir/reviews?sort=top');
    expect(top.body.data).toHaveLength(2);
    const min = await request(h.app).get('/api/v1/companies/yassir/reviews?minRating=4');
    expect(min.body.data).toHaveLength(1);
    const former = await request(h.app).get('/api/v1/companies/yassir/reviews?status=former');
    expect(former.body.data).toHaveLength(1);

    const me = await request(h.app).get('/api/v1/companies/yassir/reviews/me').set(h.auth(amine.token));
    expect(me.body.data.title).toBe('Even better after a year');
  });

  it('computes analytics, including the empty case', async () => {
    await company('r4', 'djezzy');
    const empty = await request(h.app).get('/api/v1/companies/djezzy/reviews/analytics');
    expect(empty.body.data).toMatchObject({ count: 0, avg: 0, recommendPct: 0 });

    const a = await h.user('r5');
    const b = await h.user('r6');
    await request(h.app)
      .post('/api/v1/companies/djezzy/reviews')
      .set(h.auth(a.token))
      .send(review({ rating: 5 }));
    await request(h.app)
      .post('/api/v1/companies/djezzy/reviews')
      .set(h.auth(b.token))
      .send(review({ rating: 2, recommend: false }));

    const res = await request(h.app).get('/api/v1/companies/djezzy/reviews/analytics');
    expect(res.body.data).toMatchObject({ count: 2, avg: 3.5, recommendPct: 50 });
    expect(res.body.data.breakdown.worklife).toBe(5);
    expect(res.body.data.distribution).toEqual({ 1: 0, 2: 1, 3: 0, 4: 0, 5: 1 });
  });

  it('toggles helpful votes, flags and only lets the author delete', async () => {
    await company('r7', 'sonatrach');
    const author = await h.user('r8');
    const reader = await h.user('r9');
    const created = await request(h.app)
      .post('/api/v1/companies/sonatrach/reviews')
      .set(h.auth(author.token))
      .send(review());
    const id = created.body.data._id as string;
    const base = '/api/v1/companies/sonatrach/reviews';

    const v1 = await request(h.app).post(`${base}/${id}/helpful`).set(h.auth(reader.token));
    expect(v1.body.data).toEqual({ helpfulCount: 1, helpful: true });
    const v2 = await request(h.app).post(`${base}/${id}/helpful`).set(h.auth(reader.token));
    expect(v2.body.data).toEqual({ helpfulCount: 0, helpful: false });
    const missing = await request(h.app)
      .post(`${base}/${new mongoose.Types.ObjectId()}/helpful`)
      .set(h.auth(reader.token));
    expect(missing.status).toBe(404);

    expect((await request(h.app).post(`${base}/${id}/flag`).set(h.auth(reader.token))).status).toBe(200);
    const { CompanyReviewModel } = await import('./company.reviews.model');
    expect((await CompanyReviewModel.findById(id).lean())?.flagged).toBe(true);

    await request(h.app).delete(`${base}/${id}`).set(h.auth(reader.token));
    expect(await CompanyReviewModel.exists({ _id: id })).toBeTruthy();
    await request(h.app).delete(`${base}/${id}`).set(h.auth(author.token));
    expect(await CompanyReviewModel.exists({ _id: id })).toBeNull();
  });

  it('404s every review route for an unknown company', async () => {
    const u = await h.user('r10');
    const base = '/api/v1/companies/ghost/reviews';
    expect((await request(h.app).get(base)).status).toBe(404);
    expect((await request(h.app).get(`${base}/analytics`)).status).toBe(404);
    expect((await request(h.app).get(`${base}/me`).set(h.auth(u.token))).status).toBe(404);
    expect((await request(h.app).post(base).set(h.auth(u.token)).send(review())).status).toBe(404);
  });
});
