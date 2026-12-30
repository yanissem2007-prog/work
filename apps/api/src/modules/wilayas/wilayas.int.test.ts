import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { NotificationModel } from '../notifications/notifications.model';
import { JobModel } from '../jobs/jobs.model';

const h = useTestApp();
let n = 0;

async function recruiter() {
  const r = await h.user(`rec${++n}`, { role: 'recruiter', companyName: 'Tassili Énergie' });
  const co = await request(h.app)
    .post('/api/v1/companies')
    .set(h.auth(r.token))
    .send({ slug: `tassili-${n}`, name: 'Tassili Énergie' });
  const post = async (body: Record<string, unknown>) => {
    const res = await request(h.app)
      .post('/api/v1/jobs')
      .set(h.auth(r.token))
      .send({ companyId: co.body.data._id, description: 'Une mission claire et une équipe soudée.', ...body });
    expect(res.status).toBe(201);
    return res.body.data as { _id: string; wilaya: string | null };
  };
  return { ...r, post };
}

const jobs = async (query: string, token?: string) => {
  const req = request(h.app).get(`/api/v1/jobs?${query}`);
  const res = await (token ? req.set(h.auth(token)) : req);
  expect(res.status).toBe(200);
  return res.body.data as Array<{ title: string; saved?: boolean; searchText?: string }>;
};
const titles = async (query: string) => (await jobs(query)).map((j) => j.title).sort();

describe('jobs by wilaya', () => {
  it('reads the wilaya from the location and filters on it, or around it', async () => {
    const r = await recruiter();
    expect((await r.post({ title: 'Technicien réseau', location: 'Hassi Messaoud' })).wilaya).toBe('30');
    await r.post({ title: 'Développeur Mobile', location: 'Oran' });
    await r.post({ title: 'Comptable', location: 'Mostaganem' });
    expect((await r.post({ title: 'Designer', location: 'Oran', remote: true })).wilaya).toBeNull();

    expect(await titles('wilaya=30')).toEqual(['Technicien réseau']);
    expect(await titles('wilaya=31')).toEqual(['Développeur Mobile']);
    expect(await titles('wilaya=31&radius=100')).toEqual(['Comptable', 'Développeur Mobile']);
    expect((await request(h.app).get('/api/v1/jobs?wilaya=99')).status).toBe(400);
  });

  it('follows the job when it moves', async () => {
    const r = await recruiter();
    const job = await r.post({ title: 'Comptable', location: 'Oran' });
    await request(h.app).patch(`/api/v1/jobs/${job._id}`).set(h.auth(r.token)).send({ location: 'Sétif' });
    expect(await titles('wilaya=31')).toEqual([]);
    expect(await titles('wilaya=19')).toEqual(['Comptable']);
  });

  it('summarises the market', async () => {
    const r = await recruiter();
    await r.post({ title: 'Poste A', location: 'Oran', salaryMin: 100000, salaryMax: 140000 });
    await r.post({ title: 'Poste B', location: 'Oran', salaryMin: 60000, salaryMax: 100000 });
    await r.post({ title: 'Poste C', location: 'Oran' });
    await r.post({ title: 'Poste D', remote: true });
    const { data } = (await request(h.app).get('/api/v1/wilayas')).body;
    expect(data).toMatchObject({ total: 4, remote: 1 });
    expect(data.wilayas).toHaveLength(58);
    expect(data.wilayas.find((w: { code: string }) => w.code === '31')).toEqual({
      code: '31',
      openJobs: 3,
      medianSalary: 100000
    });
  });
});

describe('job search', () => {
  it('matches word starts, without accents, across title, skills, place and company', async () => {
    const r = await recruiter();
    await r.post({ title: 'Développeur Mobile', location: 'Oran', skills: ['Kotlin'] });
    await r.post({ title: 'Ingénieur Data', location: 'Béjaïa', skills: ['Python'] });
    expect(await titles('q=dev')).toEqual(['Développeur Mobile']);
    expect(await titles('q=DEVEL%20oran')).toEqual(['Développeur Mobile']);
    expect(await titles('q=pyth%20bejaia')).toEqual(['Ingénieur Data']);
    expect(await titles(`q=${encodeURIComponent('وهران')}`)).toEqual(['Développeur Mobile']);
    expect(await titles('q=tassili')).toHaveLength(2);
    expect(await titles('q=dev%20bejaia')).toEqual([]);
    expect(await titles('q=(')).toEqual([]);
    expect((await jobs('q=dev'))[0]).not.toHaveProperty('searchText');
  });

  it('hides jobs past their closing date', async () => {
    const r = await recruiter();
    await r.post({ title: 'Trop tard' });
    await JobModel.updateOne({ title: 'Trop tard' }, { $set: { expiresAt: new Date('2020-01-01') } });
    await r.post({ title: 'Encore ouvert', expiresAt: '2999-01-01' });
    expect(await titles('')).toEqual(['Encore ouvert']);
  });

  it('pages through every job exactly once, even with equal or missing salaries', async () => {
    const r = await recruiter();
    for (const [i, salaryMin] of [90000, 90000, 90000, undefined, undefined, 120000].entries()) {
      await r.post({ title: `Poste ${i}`, salaryMin });
    }
    for (const sort of ['recent', 'salary']) {
      const seen: string[] = [];
      let cursor = '';
      do {
        const res = await request(h.app).get(`/api/v1/jobs?limit=2&sort=${sort}${cursor && `&cursor=${cursor}`}`);
        seen.push(...res.body.data.map((j: { title: string }) => j.title));
        cursor = res.body.meta.cursor ?? '';
      } while (cursor);
      expect(seen).toHaveLength(6);
      expect(new Set(seen).size).toBe(6);
      if (sort === 'salary') expect(seen[0]).toBe('Poste 5');
    }
    expect((await request(h.app).get('/api/v1/jobs?cursor=nope')).status).toBe(400);
  });

  it('counts what each other choice of a filter would show', async () => {
    const r = await recruiter();
    await r.post({ title: 'Stage A', type: 'internship' });
    await r.post({ title: 'Poste B', type: 'full-time' });
    const { data } = (await request(h.app).get('/api/v1/jobs/facets?type=internship')).body;
    expect(data.total).toBe(1);
    expect(data.byType.map((x: { _id: string }) => x._id).sort()).toEqual(['full-time', 'internship']);
  });

  it('tells a signed-in reader which jobs they saved', async () => {
    const r = await recruiter();
    const job = await r.post({ title: 'Comptable', location: 'Oran' });
    const u = await h.user('reader');
    await request(h.app).post(`/api/v1/jobs/${job._id}/save`).set(h.auth(u.token));
    expect((await jobs('', u.token))[0].saved).toBe(true);
    expect((await jobs(''))[0]).not.toHaveProperty('saved');
  });
});

describe('wilaya alerts', () => {
  const watch = (token: string, code: string) => request(h.app).put(`/api/v1/wilayas/${code}/watch`).set(h.auth(token));
  const alertsOf = (userId: string) => NotificationModel.find({ userId, type: 'job_match' }).lean();

  it('notifies watchers of that wilaya once, and nobody else', async () => {
    const r = await recruiter();
    const [oran, setif] = [await h.user('oran'), await h.user('setif')];
    expect((await watch(oran.token, '31')).body.data).toEqual(['31']);
    await watch(setif.token, '19');
    await watch(r.token, '31');

    const job = await r.post({ title: 'Développeur Mobile', location: 'Oran' });
    await vi.waitFor(async () => expect(await alertsOf(oran.id)).toHaveLength(1));
    const [alert] = await alertsOf(oran.id);
    expect(alert).toMatchObject({
      title: 'Développeur Mobile · Tassili Énergie',
      body: '31 Oran',
      href: `/jobs/${job._id}`
    });

    await request(h.app).patch(`/api/v1/jobs/${job._id}`).set(h.auth(r.token)).send({ title: 'Dev Mobile' });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(await alertsOf(oran.id)).toHaveLength(1);
    expect(await alertsOf(setif.id)).toHaveLength(0);
    expect(await alertsOf(r.id)).toHaveLength(0);
  });

  it('caps the list, ignores repeats and stops on request', async () => {
    const u = await h.user('watcher');
    for (const code of ['16', '31', '25', '19', '06']) expect((await watch(u.token, code)).status).toBe(200);
    expect((await watch(u.token, '16')).status).toBe(200);
    expect((await watch(u.token, '30')).body.error.code).toBe('WATCH_LIMIT');
    expect((await watch(u.token, '77')).status).toBe(404);
    const left = await request(h.app).delete('/api/v1/wilayas/16/watch').set(h.auth(u.token));
    expect(left.body.data).toEqual(['06', '19', '25', '31']);
    expect((await request(h.app).get('/api/v1/wilayas/watching')).status).toBe(401);
  });
});

describe('job migration', () => {
  it('completes jobs created before the derived fields, without announcing them', async () => {
    const { migrateJobs } = await import('../../config/migrate');
    const r = await recruiter();
    const job = await r.post({ title: 'Ancien poste', location: 'Oran' });
    await JobModel.collection.updateOne(
      { title: 'Ancien poste' },
      { $unset: { wilaya: '', searchText: '', announcedAt: '' } }
    );
    expect(await titles('wilaya=31')).toEqual([]);

    expect(await migrateJobs()).toBe(1);
    expect(await migrateJobs()).toBe(0);
    expect(await titles('wilaya=31&q=ancien')).toEqual(['Ancien poste']);
    expect((await JobModel.findById(job._id).lean())!.announcedAt).toBeTruthy();
  });
});
