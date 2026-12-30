import { expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { JobModel } from './jobs.model';

const h = useTestApp();
type U = Awaited<ReturnType<typeof h.user>>;
const call = (u: U, method: 'get' | 'post' | 'patch', path: string, body?: object) =>
  request(h.app)[method](`/api/v1${path}`).set(h.auth(u.token)).send(body);

async function company(n: string) {
  const u = await h.user(n, { role: 'recruiter', companyName: `Société ${n}` });
  const c = await call(u, 'post', '/companies', { slug: `co-${n}`, name: `Société ${n}` });
  const job = (over: object = {}) =>
    call(u, 'post', '/jobs', {
      companyId: c.body.data._id,
      title: 'Développeur React',
      description: 'Construire des interfaces web.',
      skills: ['React'],
      location: 'Oran',
      ...over
    });
  return { u, job };
}

it('validates what a recruiter publishes', async () => {
  const { u, job } = await company('a');
  expect((await job({ remote: true, hybrid: true })).status).toBe(400);
  expect((await job({ salaryMin: 90000, salaryMax: 50000 })).status).toBe(400);
  expect((await job({ expiresAt: '2020-01-01' })).status).toBe(400);
  expect((await job({ applyUrl: 'javascript:alert(1)' })).status).toBe(400);
  const ok = await job({ hybrid: true, responsibilities: ['Livrer'], salaryMax: 50000 });
  expect(ok.status).toBe(201);
  // Rules hold on edits too, against the values already saved.
  expect((await call(u, 'patch', `/jobs/${ok.body.data._id}`, { salaryMin: 60000 })).status).toBe(400);
  expect((await call(u, 'patch', `/jobs/${ok.body.data._id}`, { hybrid: false, remote: true })).status).toBe(200);
});

it('filters by workplace, combining remote and hybrid', async () => {
  const { u, job } = await company('b');
  await job({ title: 'Sur site' });
  await job({ title: 'Hybride', hybrid: true });
  await job({ title: 'À distance', remote: true });
  const titles = async (q: string) =>
    (await call(u, 'get', `/jobs?${q}`)).body.data.map((j: { title: string }) => j.title).sort();
  expect(await titles('hybrid=true')).toEqual(['Hybride']);
  expect(await titles('hybrid=true&remote=true')).toEqual(['Hybride', 'À distance']);
  const facets = (await call(u, 'get', '/jobs/facets?remote=true')).body.data;
  expect(facets).toMatchObject({ total: 1, remote: 1, hybrid: 1 });
});

it('runs an application from start to finish', async () => {
  const { u: recruiter, job } = await company('c');
  const candidate = await h.user('cand');
  const id = (await job()).body.data._id;
  expect((await call(recruiter, 'post', `/jobs/${id}/apply`, {})).status).not.toBe(201);

  const app = (await call(candidate, 'post', `/jobs/${id}/apply`, {})).body.data;
  const move = (status: string) => call(recruiter, 'patch', `/jobs/applications/${app._id}/status`, { status });
  expect((await move('interview')).status).toBe(200);
  // Only the candidate withdraws, and it is final for the recruiter.
  expect((await move('withdrawn')).status).toBe(400);
  const gone = await call(candidate, 'post', `/jobs/applications/${app._id}/withdraw`);
  expect(gone.body.data.timeline.map((t: { status: string }) => t.status)).toEqual([
    'submitted',
    'interview',
    'withdrawn'
  ]);
  expect((await move('offer')).status).toBe(409);
  expect((await call(candidate, 'post', `/jobs/applications/${app._id}/withdraw`)).status).toBe(404);
});

it('refuses applications after the deadline', async () => {
  const { job } = await company('d');
  const candidate = await h.user('late');
  const id = (await job()).body.data._id;
  await JobModel.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  expect((await call(candidate, 'post', `/jobs/${id}/apply`, {})).status).toBe(404);
});

it('suggests the closest open jobs first', async () => {
  const { u, job } = await company('e');
  const id = (await job()).body.data._id;
  await job({ title: 'Comptable', skills: ['Sage'] });
  await job({ title: 'Lead React', location: 'Alger' });
  await job({ title: 'Vendeur', skills: ['Vente'], location: 'Alger' });
  const similar = (await call(u, 'get', `/jobs/${id}/similar`)).body.data;
  expect(similar.map((j: { title: string }) => j.title)).toEqual(['Lead React', 'Comptable']);
  expect(similar[0].company.name).toBe('Société e');
  expect(similar[0].skillsNorm).toBeUndefined();
});
