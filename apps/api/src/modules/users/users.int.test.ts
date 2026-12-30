import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();

describe('GET /api/v1/users/:handle', () => {
  it('returns the public profile without secrets, with follow counts', async () => {
    const amine = await h.user('p1');
    const sara = await h.user('p2', { name: 'Sara Haddad' });
    await request(h.app).post(`/api/v1/users/follow/${amine.id}`).set(h.auth(sara.token));

    const res = await request(h.app).get('/api/v1/users/amine_p1');
    expect(res.status).toBe(200);
    for (const secret of ['passwordHash', 'oauth', 'email', 'loginCount', 'lastLoginAt', 'status']) {
      expect(res.body.data).not.toHaveProperty(secret);
    }
    expect(res.body.data.id).toBe(res.body.data._id);
    expect(res.body.data.oauth).toBeUndefined();
    expect(res.body.data.profile).toBeNull();
    expect(res.body.data.counts).toEqual({ followers: 1, following: 0 });
  });

  it('404s for an unknown handle', async () => {
    expect((await request(h.app).get('/api/v1/users/nobody_here')).status).toBe(404);
  });
});

describe('PATCH /api/v1/users/me', () => {
  it('updates whitelisted fields only', async () => {
    const u = await h.user('m1');
    const res = await request(h.app)
      .patch('/api/v1/users/me')
      .set(h.auth(u.token))
      .send({ headline: 'Full-stack developer · Oran', skills: ['TypeScript', 'React'], role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.data.headline).toBe('Full-stack developer · Oran');
    expect(res.body.data.skills).toEqual(['TypeScript', 'React']);
    expect(res.body.data.role).toBe('student');
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it('rejects invalid input and anonymous callers', async () => {
    const u = await h.user('m2');
    expect((await request(h.app).patch('/api/v1/users/me').set(h.auth(u.token)).send({ name: 'A' })).status).toBe(400);
    expect((await request(h.app).patch('/api/v1/users/me').send({ name: 'Amine' })).status).toBe(401);
  });
});

describe('PATCH /api/v1/users/me/profile', () => {
  it('creates then updates the profile document', async () => {
    const u = await h.user('pr1');
    const res = await request(h.app)
      .patch('/api/v1/users/me/profile')
      .set(h.auth(u.token))
      .send({
        pronouns: 'he/him',
        openToWork: true,
        experience: [{ company: 'Yassir', role: 'Backend Engineer', start: '2022-01-01', current: true }],
        education: [{ school: 'USTHB', degree: 'Master', field: 'Informatique' }],
        socials: { github: 'https://github.com/amine-dz', website: '' }
      });
    expect(res.status).toBe(200);
    const unsafe = await request(h.app)
      .patch('/api/v1/users/me/profile')
      .set(h.auth(u.token))
      .send({ socials: { website: 'javascript:alert(1)' } });
    expect(unsafe.status).toBe(400);
    expect(res.body.data.experience[0].company).toBe('Yassir');
    expect(res.body.data.openToWork).toBe(true);

    const again = await request(h.app).patch('/api/v1/users/me/profile').set(h.auth(u.token)).send({ hiring: true });
    expect(again.body.data._id).toBe(res.body.data._id);
    expect(again.body.data.pronouns).toBe('he/him');

    const pub = await request(h.app).get('/api/v1/users/amine_pr1');
    expect(pub.body.data.profile.socials.github).toBe('https://github.com/amine-dz');
  });

  it('rejects a portfolio item with a bad url', async () => {
    const u = await h.user('pr2');
    const res = await request(h.app)
      .patch('/api/v1/users/me/profile')
      .set(h.auth(u.token))
      .send({ portfolio: [{ title: 'Darna app', url: 'not-a-url' }] });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/users/search', () => {
  it('searches by text and returns nothing for an empty query', async () => {
    const { UserModel } = await import('../auth/auth.model');
    await UserModel.init();
    const u = await h.user('q1', { name: 'Yacine Boudiaf' });
    await h.user('q2', { name: 'Lina Mansouri' });

    const empty = await request(h.app).get('/api/v1/users/search').set(h.auth(u.token));
    expect(empty.body.data).toEqual([]);

    const res = await request(h.app).get('/api/v1/users/search?q=Mansouri').set(h.auth(u.token));
    expect(res.body.data.map((x: any) => x.handle)).toEqual(['amine_q2']);
    expect((await request(h.app).get('/api/v1/users/search?q=x')).status).toBe(401);
  });
});

describe('follows', () => {
  it('follows idempotently, lists both directions and unfollows', async () => {
    const a = await h.user('f1');
    const b = await h.user('f2', { name: 'Sara Haddad' });

    expect((await request(h.app).post(`/api/v1/users/follow/${a.id}`).set(h.auth(a.token))).status).toBe(400);

    expect((await request(h.app).post(`/api/v1/users/follow/${b.id}`).set(h.auth(a.token))).status).toBe(201);
    expect((await request(h.app).post(`/api/v1/users/follow/${b.id}`).set(h.auth(a.token))).status).toBe(201);

    const followers = await request(h.app).get(`/api/v1/users/${b.id}/followers`);
    expect(followers.body.data.map((u: any) => u.handle)).toEqual(['amine_f1']);
    const following = await request(h.app).get(`/api/v1/users/${a.id}/following`);
    expect(following.body.data.map((u: any) => u.handle)).toEqual(['amine_f2']);

    const is = await request(h.app).get(`/api/v1/users/${b.id}/is-following`).set(h.auth(a.token));
    expect(is.body.data).toEqual({ following: true });

    await request(h.app).delete(`/api/v1/users/follow/${b.id}`).set(h.auth(a.token));
    const isNot = await request(h.app).get(`/api/v1/users/${b.id}/is-following`).set(h.auth(a.token));
    expect(isNot.body.data).toEqual({ following: false });
  });

  it('answers 400 for a malformed user id', async () => {
    const a = await h.user('f3');
    expect((await request(h.app).post('/api/v1/users/follow/not-an-id').set(h.auth(a.token))).status).toBe(400);
  });
});

describe('friends', () => {
  it('request → accept by the addressee only → list → remove', async () => {
    const a = await h.user('fr1');
    const b = await h.user('fr2', { name: 'Sara Haddad' });
    const c = await h.user('fr3', { name: 'Karim Ziani' });

    expect((await request(h.app).post(`/api/v1/users/friends/${a.id}/request`).set(h.auth(a.token))).status).toBe(400);

    const req = await request(h.app).post(`/api/v1/users/friends/${b.id}/request`).set(h.auth(a.token));
    expect(req.status).toBe(201);
    expect(req.body.data.status).toBe('pending');
    const id = req.body.data._id as string;

    const reverse = await request(h.app).post(`/api/v1/users/friends/${a.id}/request`).set(h.auth(b.token));
    expect(reverse.body.data._id).toBe(id);

    const inbox = await request(h.app).get('/api/v1/users/friends/requests').set(h.auth(b.token));
    expect(inbox.body.data.requests).toHaveLength(1);
    expect(inbox.body.data.users[0].handle).toBe('amine_fr1');

    expect((await request(h.app).post(`/api/v1/users/friends/${id}/accept`).set(h.auth(a.token))).status).toBe(404);
    expect((await request(h.app).post(`/api/v1/users/friends/${id}/accept`).set(h.auth(c.token))).status).toBe(404);
    const accepted = await request(h.app).post(`/api/v1/users/friends/${id}/accept`).set(h.auth(b.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.status).toBe('accepted');

    const listA = await request(h.app).get('/api/v1/users/friends').set(h.auth(a.token));
    expect(listA.body.data.map((u: any) => u.handle)).toEqual(['amine_fr2']);
    const listB = await request(h.app).get('/api/v1/users/friends').set(h.auth(b.token));
    expect(listB.body.data.map((u: any) => u.handle)).toEqual(['amine_fr1']);

    await request(h.app).delete(`/api/v1/users/friends/${id}`).set(h.auth(c.token));
    expect((await request(h.app).get('/api/v1/users/friends').set(h.auth(a.token))).body.data).toHaveLength(1);
    await request(h.app).delete(`/api/v1/users/friends/${id}`).set(h.auth(b.token));
    expect((await request(h.app).get('/api/v1/users/friends').set(h.auth(a.token))).body.data).toHaveLength(0);
  });
});

describe('GET /api/v1/users/suggestions', () => {
  it('suggests active users I do not follow yet, in the client User shape', async () => {
    const { UserModel } = await import('../auth/auth.model');
    const me = await h.user('s1');
    const followed = await h.user('s2');
    const fresh = await h.user('s3', { name: 'Lina Mansouri' });
    await h.user('s4');
    await UserModel.updateMany(
      { _id: { $in: [me.id, followed.id, fresh.id].map((i) => new mongoose.Types.ObjectId(i)) } },
      { $set: { status: 'active' } }
    );
    await request(h.app).post(`/api/v1/users/follow/${followed.id}`).set(h.auth(me.token));

    const res = await request(h.app).get('/api/v1/users/suggestions').set(h.auth(me.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: fresh.id, handle: 'amine_s3', name: 'Lina Mansouri', avatar: null, headline: null, role: 'student' }
    ]);
  });
});

describe('profile visibility and links', () => {
  it('hides a members-only profile from visitors', async () => {
    const u = await h.user('prive');
    const patch = (body: object) => request(h.app).patch('/api/v1/users/me/profile').set(h.auth(u.token)).send(body);
    expect((await patch({ visibility: 'members', languages: [{ name: 'Tamazight', level: 'native' }] })).status).toBe(
      200
    );
    expect((await request(h.app).get(`/api/v1/users/${u.handle}`)).status).toBe(401);
    const seen = await request(h.app).get(`/api/v1/users/${u.handle}`).set(h.auth(u.token));
    expect(seen.body.data.profile.languages).toEqual([{ name: 'Tamazight', level: 'native' }]);
    expect((await patch({ portfolio: [{ title: 'x', url: 'javascript:alert(1)' }] })).status).toBe(400);
  });
});
