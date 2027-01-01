import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();
const api = () => request(h.app);

async function recruiter() {
  const r = await h.user('rec', { role: 'recruiter', companyName: 'Atelier' });
  const c = await api().post('/api/v1/companies').set(h.auth(r.token)).send({ slug: 'atelier', name: 'Atelier' });
  const post = (job: object) =>
    api()
      .post('/api/v1/jobs')
      .set(h.auth(r.token))
      .send({ companyId: c.body.data._id, description: 'Une description assez longue.', ...job });
  return { ...r, post };
}

const notified = async (token: string) => {
  // The announcement runs after the answer to the recruiter.
  await new Promise((r) => setTimeout(r, 400));
  const res = await api().get('/api/v1/notifications?category=jobs').set(h.auth(token));
  return res.body.data.map((n: { title: string }) => n.title);
};

describe('job alerts', () => {
  it('keeps one copy of each search, lists and deletes them', async () => {
    const { token } = await h.user('a');
    const save = (query: object) => api().post('/api/v1/jobs/alerts').set(h.auth(token)).send(query);
    await save({ q: 'react', wilaya: '16' });
    const again = await save({ wilaya: '16', q: 'react' });
    expect(again.status).toBe(201);
    expect(again.body.data).toHaveLength(1);
    expect(again.body.data[0].query).toEqual({ q: 'react', wilaya: '16' });

    const other = await h.user('b');
    const path = `/api/v1/jobs/alerts/${again.body.data[0]._id}`;
    expect((await api().delete(path).set(h.auth(other.token))).status).toBe(404);
    expect((await api().delete(path).set(h.auth(token))).body.data).toEqual([]);
  });

  it('refuses an empty or unknown search, and a visitor', async () => {
    const { token } = await h.user('a');
    for (const query of [{}, { wilaya: '99' }, { anything: 'x' }]) {
      expect((await api().post('/api/v1/jobs/alerts').set(h.auth(token)).send(query)).status).toBe(400);
    }
    expect((await api().get('/api/v1/jobs/alerts')).status).toBe(401);
  });

  it('stops at ten alerts', async () => {
    const { token } = await h.user('a');
    const save = (q: string) => api().post('/api/v1/jobs/alerts').set(h.auth(token)).send({ q });
    for (let i = 0; i < 10; i++) await save(`poste ${i}`);
    expect((await save('de trop')).body.error.code).toBe('ALERT_LIMIT');
  });

  it('announces a new job once to those whose search finds it', async () => {
    const rec = await recruiter();
    const [wants, other] = [await h.user('a'), await h.user('b')];
    const save = (token: string, query: object) => api().post('/api/v1/jobs/alerts').set(h.auth(token)).send(query);
    await save(wants.token, { remote: 'true', skills: 'JavaScript' });
    await save(wants.token, { q: 'dev' });
    await save(other.token, { wilaya: '31' });

    const job = await rec.post({ title: 'Développeur web', skills: ['JS'], remote: true });
    expect(job.status).toBe(201);
    expect(await notified(wants.token)).toEqual(['Développeur web · Atelier']);
    expect(await notified(other.token)).toEqual([]);

    await api().patch(`/api/v1/jobs/${job.body.data._id}`).set(h.auth(rec.token)).send({ title: 'Développeur web 2' });
    expect(await notified(wants.token)).toHaveLength(1);
  });
});

describe('duplicate jobs', () => {
  it('refuses the same opening twice until the first is closed', async () => {
    const rec = await recruiter();
    const first = await rec.post({ title: 'Comptable', location: 'Sétif' });
    expect((await rec.post({ title: 'comptable ', location: 'Setif' })).body.error.code).toBe('DUPLICATE_JOB');
    expect((await rec.post({ title: 'Comptable', location: 'Oran' })).status).toBe(201);
    await api().patch(`/api/v1/jobs/${first.body.data._id}`).set(h.auth(rec.token)).send({ status: 'closed' });
    expect((await rec.post({ title: 'Comptable', location: 'Sétif' })).status).toBe(201);
  });
});

describe('work preferences', () => {
  it('are saved with the profile and shown to nobody else', async () => {
    const [me, other] = [await h.user('a'), await h.user('b')];
    const preferences = { remote: true, wilayas: ['16', '31'], salaryMin: 90_000 };
    const saved = await api().patch('/api/v1/users/me/profile').set(h.auth(me.token)).send({ preferences });
    expect(saved.status).toBe(200);
    const view = (token?: string) => {
      const req = api().get(`/api/v1/users/${me.handle}`);
      return token ? req.set(h.auth(token)) : req;
    };
    expect((await view(me.token)).body.data.profile.preferences).toMatchObject(preferences);
    for (const token of [other.token, undefined]) {
      expect((await view(token)).body.data.profile.preferences).toBeUndefined();
    }
  });
});
