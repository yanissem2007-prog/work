import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { UserModel } from '../auth/auth.model';

const h = useTestApp();

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (token: string, method: Method, path: string, body?: object) =>
  request(h.app)[method](`/api/v1${path}`).set(h.auth(token)).send(body);

const recruiterNamed = (n: string) => h.user(n, { role: 'recruiter', companyName: 'Atelier' });

/** A company with one job, and a candidate who applied to it. */
async function scene() {
  const owner = await recruiterNamed('owner');
  const company = (await call(owner.token, 'post', '/companies', { slug: 'atelier', name: 'Atelier' })).body.data;
  const job = (
    await call(owner.token, 'post', '/jobs', {
      companyId: company._id,
      title: 'Développeur',
      description: 'Une description assez longue.',
      skills: ['JavaScript', 'Docker']
    })
  ).body.data;
  const candidate = await h.user('cand');
  await call(candidate.token, 'patch', '/users/me', { skills: ['JS'] });
  await call(candidate.token, 'patch', '/users/me/profile', {
    preferences: { remote: true, wilayas: [], salaryMin: 200_000 }
  });
  const app = (await call(candidate.token, 'post', `/jobs/${job._id}/apply`, {})).body.data;
  return { owner, company, job, candidate, app };
}

const inOneDay = () => new Date(Date.now() + 86_400_000).toISOString();

describe('applicants', () => {
  it('shows how each one fits, without what they keep private', async () => {
    const { owner, job } = await scene();
    const [row] = (await call(owner.token, 'get', `/jobs/${job._id}/applications`)).body.data;
    expect(row.fit).toMatchObject({ matchedSkills: ['javascript'], missingSkills: ['docker'] });
    expect(Object.keys(row.fit).sort()).toEqual(['match', 'matchedSkills', 'missingSkills']);
    expect(JSON.stringify(row)).not.toContain('200000');
  });

  it('keeps the shortlist away from the candidate', async () => {
    const { owner, candidate, app } = await scene();
    const path = `/jobs/applications/${app._id}/shortlist`;
    expect((await call(owner.token, 'patch', path, { shortlisted: true })).body.data.shortlisted).toBe(true);
    expect((await call(candidate.token, 'patch', path, { shortlisted: true })).status).toBe(403);
    const [mine] = (await call(candidate.token, 'get', '/jobs/applications')).body.data;
    expect(mine).not.toHaveProperty('shortlisted');
  });

  it('plans an interview, tells the candidate, and cancels it', async () => {
    const { owner, candidate, app } = await scene();
    const path = `/jobs/applications/${app._id}/interview`;
    const plan = { at: inOneDay(), mode: 'online', place: 'https://meet.example.com/abc' };
    for (const wrong of [
      { ...plan, at: '2020-01-01' },
      { ...plan, place: 'javascript:alert(1)' },
      { ...plan, mode: 'telepathy' }
    ]) {
      expect((await call(owner.token, 'put', path, wrong)).status).toBe(400);
    }
    const planned = await call(owner.token, 'put', path, plan);
    expect(planned.body.data).toMatchObject({ status: 'interview', interview: plan });

    const [mine] = (await call(candidate.token, 'get', '/jobs/applications')).body.data;
    expect(mine.interview).toMatchObject(plan);
    await new Promise((r) => setTimeout(r, 300));
    const news = (await call(candidate.token, 'get', '/notifications')).body.data;
    expect(news.find((n: { type: string }) => n.type === 'application_status').data).toEqual({
      status: 'interview',
      interviewAt: plan.at
    });

    expect((await call(owner.token, 'delete', path)).body.data.interview).toBeUndefined();
    expect((await call(owner.token, 'delete', path)).status).toBe(404);
  });

  it('refuses other recruiters', async () => {
    const { job, app } = await scene();
    const other = await recruiterNamed('other');
    expect((await call(other.token, 'get', `/jobs/${job._id}/applications`)).status).toBe(404);
    const plan = { at: inOneDay(), mode: 'phone', place: '0550 00 00 00' };
    expect((await call(other.token, 'put', `/jobs/applications/${app._id}/interview`, plan)).status).toBe(403);
  });
});

describe('company team', () => {
  it('gives a colleague the jobs and takes them back', async () => {
    const { owner, job, candidate } = await scene();
    const colleague = await recruiterNamed('coll');
    const add = (handle: string) => call(owner.token, 'post', '/companies/atelier/team', { handle });

    expect((await add(candidate.handle)).body.error.code).toBe('NOT_A_RECRUITER');
    expect((await add('personne')).body.error.code).toBe('NO_SUCH_MEMBER');
    expect((await add(`@${colleague.handle}`)).body.data).toHaveLength(2);

    const applicants = () => call(colleague.token, 'get', `/jobs/${job._id}/applications`);
    expect((await applicants()).body.data).toHaveLength(1);
    expect((await call(colleague.token, 'get', '/jobs/manage/mine')).body.data).toHaveLength(1);
    expect((await call(colleague.token, 'get', '/companies/atelier/insights')).body.data).toMatchObject({
      openJobs: 1,
      applications: 1,
      byStatus: { submitted: 1 }
    });
    // Colleagues recruit; only the owner decides who is in.
    expect((await call(colleague.token, 'post', '/companies/atelier/team', { handle: 'x' })).status).toBe(404);

    expect((await call(owner.token, 'delete', `/companies/atelier/team/${owner.id}`)).status).toBe(400);
    expect((await call(owner.token, 'delete', `/companies/atelier/team/${colleague.id}`)).status).toBe(200);
    expect((await applicants()).status).toBe(404);
  });

  it('is not shown to others', async () => {
    const { candidate } = await scene();
    for (const page of ['team', 'insights', 'verification']) {
      expect((await call(candidate.token, 'get', `/companies/atelier/${page}`)).status).toBe(404);
    }
    expect((await request(h.app).get('/api/v1/companies/atelier')).body.data).not.toHaveProperty('members');
  });
});

describe('company verification', () => {
  const papers = { registryNumber: '16/00-1234567 B 24', contact: 'contact@atelier.dz' };

  async function moderator() {
    const user = await h.user('mod');
    await UserModel.updateOne({ _id: user.id }, { $set: { role: 'moderator' } });
    const login = await request(h.app)
      .post('/api/v1/auth/login')
      .send({ email: 'umod@work.dz', password: 'password123' });
    return login.body.data.accessToken as string;
  }

  it('is asked by the owner, decided by a moderator and lost with a new name', async () => {
    const { owner } = await scene();
    const mod = await moderator();
    const ask = () => call(owner.token, 'post', '/companies/atelier/verification', papers);
    const isVerified = async () => (await request(h.app).get('/api/v1/companies/atelier')).body.data.verified;

    expect((await ask()).status).toBe(201);
    expect((await ask()).status).toBe(409);
    expect((await call(owner.token, 'get', '/companies/verifications')).status).toBe(403);

    const pending = async () => (await call(mod, 'get', '/companies/verifications')).body.data;
    const [first] = await pending();
    expect(first).toMatchObject({ ...papers, company: { slug: 'atelier' } });
    const decide = (id: string, body: object) => call(mod, 'patch', `/companies/verifications/${id}`, body);
    expect((await decide(first._id, { approve: false })).status).toBe(400);
    await decide(first._id, { approve: false, reason: 'Numéro illisible' });
    expect(await isVerified()).toBe(false);
    expect((await call(owner.token, 'get', '/companies/atelier/verification')).body.data.request).toMatchObject({
      status: 'refused',
      reason: 'Numéro illisible'
    });

    await ask();
    await decide((await pending())[0]._id, { approve: true });
    expect(await isVerified()).toBe(true);

    await call(owner.token, 'patch', '/companies/atelier', { description: 'Nouveau texte' });
    expect(await isVerified()).toBe(true);
    await call(owner.token, 'patch', '/companies/atelier', { name: 'Sonatrach' });
    expect(await isVerified()).toBe(false);
  });
});
