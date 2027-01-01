import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();

async function newCv(token: string, body: Record<string, unknown> = {}) {
  const res = await request(h.app).post('/api/v1/cv').set(h.auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; title: string; sections: Array<{ id: string; type: string }> };
}

describe('CV CRUD', () => {
  it('requires a token', async () => {
    expect((await request(h.app).get('/api/v1/cv')).status).toBe(401);
    expect((await request(h.app).post('/api/v1/cv').send({})).status).toBe(401);
  });

  it('creates a CV with default sections and lists only my CVs', async () => {
    const amine = await h.user('c1');
    const sara = await h.user('c2', { name: 'Sara Haddad' });

    const cv = await newCv(amine.token, { title: 'CV Yassir', template: 'editorial' });
    expect(cv.title).toBe('CV Yassir');
    expect(cv.sections.map((s) => s.type)).toEqual([
      'personal',
      'summary',
      'experience',
      'education',
      'skills',
      'projects',
      'languages',
      'links'
    ]);
    const plain = await newCv(sara.token);
    expect(plain).toMatchObject({ title: 'Untitled CV', template: 'minimal' });

    const mine = await request(h.app).get('/api/v1/cv').set(h.auth(amine.token));
    expect(mine.body.data.map((c: any) => c._id)).toEqual([cv._id]);
  });

  it('rejects an unknown template', async () => {
    const u = await h.user('c3');
    expect((await request(h.app).post('/api/v1/cv').set(h.auth(u.token)).send({ template: 'comic' })).status).toBe(400);
  });

  it('keeps other users out of my CV (404 on read, edit, duplicate, publish; no-op delete)', async () => {
    const owner = await h.user('c4');
    const intruder = await h.user('c5');
    const cv = await newCv(owner.token);
    const as = (t: string) => h.auth(t);

    expect((await request(h.app).get(`/api/v1/cv/${cv._id}`).set(as(intruder.token))).status).toBe(404);
    expect(
      (await request(h.app).patch(`/api/v1/cv/${cv._id}`).set(as(intruder.token)).send({ title: 'Mine now' })).status
    ).toBe(404);
    expect((await request(h.app).post(`/api/v1/cv/${cv._id}/duplicate`).set(as(intruder.token))).status).toBe(404);
    expect((await request(h.app).post(`/api/v1/cv/${cv._id}/publish`).set(as(intruder.token))).status).toBe(404);

    await request(h.app).delete(`/api/v1/cv/${cv._id}`).set(as(intruder.token));
    expect((await request(h.app).get(`/api/v1/cv/${cv._id}`).set(as(owner.token))).status).toBe(200);
  });

  it('updates sections and validates them', async () => {
    const u = await h.user('c6');
    const cv = await newCv(u.token);

    const bad = await request(h.app)
      .patch(`/api/v1/cv/${cv._id}`)
      .set(h.auth(u.token))
      .send({ sections: [{ id: 'x', type: 'hobbies' }] });
    expect(bad.status).toBe(400);

    const res = await request(h.app)
      .patch(`/api/v1/cv/${cv._id}`)
      .set(h.auth(u.token))
      .send({
        title: 'CV Djezzy',
        sections: [{ id: 's1', type: 'skills', title: 'Compétences', items: [{ name: 'Kotlin' }] }]
      });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('CV Djezzy');
    expect(res.body.data.sections).toHaveLength(1);
    expect(res.body.data.sections[0].items).toEqual([{ name: 'Kotlin' }]);
  });

  it('duplicates with fresh section ids, then deletes', async () => {
    const u = await h.user('c7');
    const cv = await newCv(u.token, { title: 'CV Sonatrach' });

    const dup = await request(h.app).post(`/api/v1/cv/${cv._id}/duplicate`).set(h.auth(u.token));
    expect(dup.status).toBe(201);
    expect(dup.body.data.title).toBe('CV Sonatrach (2)');
    expect(dup.body.data.sections).toHaveLength(cv.sections.length);
    const originalIds = new Set(cv.sections.map((s) => s.id));
    expect(dup.body.data.sections.some((s: any) => originalIds.has(s.id))).toBe(false);

    expect((await request(h.app).delete(`/api/v1/cv/${cv._id}`).set(h.auth(u.token))).status).toBe(200);
    expect((await request(h.app).get(`/api/v1/cv/${cv._id}`).set(h.auth(u.token))).status).toBe(404);
  });

  it('keeps one version per editing session and can go back and forth', async () => {
    const u = await h.user('v1');
    const other = await h.user('v2');
    const cv = await newCv(u.token, { title: 'Avant', language: 'fr' });
    const path = `/api/v1/cv/${cv._id}`;
    const edit = (body: object) => request(h.app).patch(path).set(h.auth(u.token)).send(body);
    const versions = async () => (await request(h.app).get(`${path}/versions`).set(h.auth(u.token))).body.data;
    await edit({ title: 'Pendant', language: 'ar' });
    await edit({ title: 'Après' });
    const [first, ...rest] = await versions();
    expect(first.title).toBe('Avant');
    expect(rest).toEqual([]);

    const restore = (token: string) => request(h.app).post(`${path}/versions/${first._id}/restore`).set(h.auth(token));
    expect((await restore(other.token)).status).toBe(404);
    expect((await request(h.app).get(`${path}/versions`).set(h.auth(other.token))).status).toBe(404);
    expect((await restore(u.token)).body.data).toMatchObject({ title: 'Avant', language: 'fr' });
    expect((await versions()).map((v: { title: string }) => v.title)).toEqual(['Après', 'Avant']);
  });

  it('answers 404 for an unknown id and 400 for a malformed one', async () => {
    const u = await h.user('c8');
    expect((await request(h.app).get(`/api/v1/cv/${new mongoose.Types.ObjectId()}`).set(h.auth(u.token))).status).toBe(
      404
    );
    expect((await request(h.app).get('/api/v1/cv/garbage').set(h.auth(u.token))).status).toBe(400);
  });
});

describe('publishing', () => {
  it('publishes a CV that anyone can read by slug', async () => {
    const u = await h.user('pb1');
    const cv = await newCv(u.token, { title: 'CV Public' });
    const pub = await request(h.app).post(`/api/v1/cv/${cv._id}/publish`).set(h.auth(u.token));
    expect(pub.status).toBe(200);
    expect(pub.body.data.publicSlug).toMatch(/^[0-9a-f]{12}$/);

    const view = await request(h.app).get(`/api/v1/cv/public/${pub.body.data.publicSlug}`);
    expect(view.status).toBe(200);
    expect(view.body.data.title).toBe('CV Public');

    expect((await request(h.app).get('/api/v1/cv/public/unknown')).status).toBe(404);
  });
});

describe('POST /api/v1/cv/ai/suggest', () => {
  const suggest = (token: string, body: object) =>
    request(h.app).post('/api/v1/cv/ai/suggest').set(h.auth(token)).send(body);

  it('says the AI is unavailable rather than returning sample text', async () => {
    const u = await h.user('ai1');
    const res = await suggest(u.token, { kind: 'summary', context: { name: 'Amine' } });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_UNAVAILABLE');
  });

  it('rejects an unknown kind', async () => {
    const u = await h.user('ai2');
    expect((await suggest(u.token, { kind: 'poem' })).status).toBe(400);
  });
});
