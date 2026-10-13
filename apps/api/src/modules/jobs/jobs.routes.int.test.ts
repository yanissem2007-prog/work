import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();

async function recruiterWithCompany(n: string, slug: string) {
  const r = await h.user(n, { role: 'recruiter', companyName: 'Yassir', name: `Nadia ${n}` });
  const c = await request(h.app).post('/api/v1/companies').set(h.auth(r.token)).send({ slug, name: slug });
  expect(c.status).toBe(201);
  return { ...r, companyId: c.body.data._id as string };
}

async function postJob(token: string, companyId: string, extra: Record<string, unknown> = {}) {
  const res = await request(h.app)
    .post('/api/v1/jobs')
    .set(h.auth(token))
    .send({
      companyId,
      title: 'Backend Engineer',
      description: 'Build the payments core for riders across Algiers.',
      ...extra
    });
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; title: string };
}

describe('POST /api/v1/jobs', () => {
  it('requires a token', async () => {
    const res = await request(h.app).post('/api/v1/jobs').send({});
    expect(res.status).toBe(401);
  });

  it('forbids students from posting jobs', async () => {
    const s = await h.user('s1');
    const res = await request(h.app).post('/api/v1/jobs').set(h.auth(s.token)).send({});
    expect(res.status).toBe(403);
  });

  it('validates the payload', async () => {
    const r = await recruiterWithCompany('r1', 'yassir');
    const res = await request(h.app)
      .post('/api/v1/jobs')
      .set(h.auth(r.token))
      .send({ companyId: r.companyId, title: 'QA', description: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('404s for an unknown company', async () => {
    const r = await recruiterWithCompany('r2', 'djezzy');
    const res = await request(h.app).post('/api/v1/jobs').set(h.auth(r.token)).send({
      companyId: new mongoose.Types.ObjectId().toString(),
      title: 'Network Engineer',
      description: 'Run the 4G core network across 48 wilayas.'
    });
    expect(res.status).toBe(404);
  });

  it('refuses to post under a company the recruiter does not belong to', async () => {
    const owner = await recruiterWithCompany('r3', 'ooredoo');
    const stranger = await h.user('r4', { role: 'recruiter', companyName: 'Djezzy' });
    const res = await request(h.app)
      .post('/api/v1/jobs')
      .set(h.auth(stranger.token))
      .send({ companyId: owner.companyId, title: 'Data Engineer', description: 'Own the data lake in Oran office.' });
    expect(res.status).toBe(403);
  });

  it('creates the job with defaults and bumps the company job count', async () => {
    const r = await recruiterWithCompany('r5', 'cevital');
    const job = await postJob(r.token, r.companyId, { skills: ['Node.js'], salaryMin: 150000 });
    expect(job).toMatchObject({ type: 'full-time', experienceLevel: 'mid', currency: 'DZD', remote: false });

    const company = await request(h.app).get('/api/v1/companies/cevital');
    expect(company.body.data.jobsCount).toBe(1);
    expect(company.body.data.jobs).toHaveLength(1);
  });
});

describe('GET /api/v1/jobs', () => {
  it('lists open jobs only, with company attached, and filters', async () => {
    const r = await recruiterWithCompany('l1', 'yassir');
    await postJob(r.token, r.companyId, {
      title: 'React Developer',
      type: 'contract',
      remote: true,
      region: 'Centre',
      skills: ['React'],
      salaryMin: 200000
    });
    await postJob(r.token, r.companyId, {
      title: 'Go Developer',
      experienceLevel: 'senior',
      region: 'Ouest',
      skills: ['Go'],
      salaryMin: 120000
    });
    const draft = await postJob(r.token, r.companyId, { title: 'Hidden Draft' });
    await request(h.app).patch(`/api/v1/jobs/${draft._id}`).set(h.auth(r.token)).send({ status: 'draft' });

    const all = await request(h.app).get('/api/v1/jobs');
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.data[0].company.slug).toBe('yassir');
    expect(all.body.meta.cursor).toBeUndefined();

    const q = (qs: string) => request(h.app).get(`/api/v1/jobs?${qs}`);
    expect((await q('remote=true')).body.data.map((j: any) => j.title)).toEqual(['React Developer']);
    expect((await q('type=contract')).body.data).toHaveLength(1);
    expect((await q('experience=senior')).body.data[0].title).toBe('Go Developer');
    expect((await q('region=Ouest')).body.data).toHaveLength(1);
    expect((await q('skills=react')).body.data[0].title).toBe('React Developer');
    expect((await q(`company=${r.companyId}`)).body.data).toHaveLength(2);
    expect((await q('salaryMin=150000')).body.data).toHaveLength(1);
    expect((await q('sort=salary')).body.data[0].title).toBe('React Developer');
  });

  it('paginates with a cursor', async () => {
    const r = await recruiterWithCompany('l2', 'sonelgaz');
    for (const t of ['Electrical Engineer', 'Grid Analyst', 'SCADA Engineer'])
      await postJob(r.token, r.companyId, { title: t });

    const first = await request(h.app).get('/api/v1/jobs?limit=2');
    expect(first.body.data).toHaveLength(2);
    expect(first.body.meta.cursor).toBeTruthy();

    const next = await request(h.app).get(`/api/v1/jobs?limit=2&cursor=${encodeURIComponent(first.body.meta.cursor)}`);
    expect(next.body.data).toHaveLength(1);
  });

  it('supports full-text search', async () => {
    const { JobModel } = await import('./jobs.model');
    await JobModel.init();
    const r = await recruiterWithCompany('l3', 'mobilis');
    await postJob(r.token, r.companyId, { title: 'Kotlin Engineer' });
    await postJob(r.token, r.companyId, { title: 'Accountant', description: 'Handle DZD ledgers and tax filings.' });
    const res = await request(h.app).get('/api/v1/jobs?q=kotlin');
    expect(res.body.data.map((j: any) => j.title)).toEqual(['Kotlin Engineer']);
  });

  it('rejects a malformed company filter with 400', async () => {
    const res = await request(h.app).get('/api/v1/jobs?company=not-an-id');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/jobs/facets', () => {
  it('returns counts per facet', async () => {
    const r = await recruiterWithCompany('f1', 'yassir');
    await postJob(r.token, r.companyId, { type: 'internship', remote: true, region: 'Est' });
    await postJob(r.token, r.companyId, { type: 'full-time', region: 'Est' });
    const res = await request(h.app).get('/api/v1/jobs/facets');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.remote).toBe(1);
    expect(res.body.data.byRegion).toEqual([{ _id: 'Est', count: 2 }]);
    expect(res.body.data.byType).toHaveLength(2);
  });
});

describe('GET /api/v1/jobs/:id', () => {
  it('returns the job with its company and counts the view', async () => {
    const r = await recruiterWithCompany('d1', 'djezzy');
    const job = await postJob(r.token, r.companyId);
    await request(h.app).get(`/api/v1/jobs/${job._id}`);
    const res = await request(h.app).get(`/api/v1/jobs/${job._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.viewsCount).toBe(2);
    expect(res.body.data.company.slug).toBe('djezzy');
  });

  it('404s for unknown and draft jobs', async () => {
    const r = await recruiterWithCompany('d2', 'cosider');
    const job = await postJob(r.token, r.companyId);
    await request(h.app).patch(`/api/v1/jobs/${job._id}`).set(h.auth(r.token)).send({ status: 'draft' });
    expect((await request(h.app).get(`/api/v1/jobs/${job._id}`)).status).toBe(404);
    expect((await request(h.app).get(`/api/v1/jobs/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });

  it('answers 400 for a malformed id instead of crashing', async () => {
    const res = await request(h.app).get('/api/v1/jobs/not-an-id');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });
});

describe('PATCH / DELETE /api/v1/jobs/:id ownership', () => {
  it('only the posting recruiter may edit or close the job', async () => {
    const owner = await recruiterWithCompany('o1', 'yassir');
    const other = await h.user('o2', { role: 'recruiter', companyName: 'Djezzy' });
    const job = await postJob(owner.token, owner.companyId);

    const edit = await request(h.app)
      .patch(`/api/v1/jobs/${job._id}`)
      .set(h.auth(other.token))
      .send({ title: 'Hijacked' });
    expect(edit.status).toBe(404);
    const del = await request(h.app).delete(`/api/v1/jobs/${job._id}`).set(h.auth(other.token));
    expect(del.status).toBe(404);

    const ok = await request(h.app).delete(`/api/v1/jobs/${job._id}`).set(h.auth(owner.token));
    expect(ok.status).toBe(200);
    const after = await request(h.app).get(`/api/v1/jobs/${job._id}`);
    expect(after.body.data.status).toBe('closed');
    const list = await request(h.app).get('/api/v1/jobs');
    expect(list.body.data).toHaveLength(0);
  });

  it('lists the recruiter dashboard jobs and forbids students', async () => {
    const owner = await recruiterWithCompany('o3', 'sonatrach');
    await postJob(owner.token, owner.companyId);
    const mine = await request(h.app).get('/api/v1/jobs/manage/mine').set(h.auth(owner.token));
    expect(mine.body.data).toHaveLength(1);

    const s = await h.user('o4');
    expect((await request(h.app).get('/api/v1/jobs/manage/mine').set(h.auth(s.token))).status).toBe(403);
  });
});

describe('saving jobs', () => {
  it('toggles a saved job and lists it', async () => {
    const r = await recruiterWithCompany('sv1', 'yassir');
    const job = await postJob(r.token, r.companyId);
    const s = await h.user('sv2', { name: 'Sara Haddad' });

    const save = await request(h.app).post(`/api/v1/jobs/${job._id}/save`).set(h.auth(s.token));
    expect(save.body.data).toEqual({ saved: true });
    const saved = await request(h.app).get('/api/v1/jobs/saved').set(h.auth(s.token));
    expect(saved.body.data.map((j: any) => j._id)).toEqual([job._id]);

    const unsave = await request(h.app).post(`/api/v1/jobs/${job._id}/save`).set(h.auth(s.token));
    expect(unsave.body.data).toEqual({ saved: false });
    expect((await request(h.app).get('/api/v1/jobs/saved').set(h.auth(s.token))).body.data).toHaveLength(0);
  });

  it('requires login', async () => {
    expect((await request(h.app).get('/api/v1/jobs/saved')).status).toBe(401);
  });
});

describe('recommended jobs', () => {
  it('prefers jobs matching the user skills and falls back to recent ones', async () => {
    const r = await recruiterWithCompany('rc1', 'yassir');
    await postJob(r.token, r.companyId, { title: 'Flutter Developer', skills: ['Flutter'] });
    await postJob(r.token, r.companyId, { title: 'PHP Developer', skills: ['PHP'] });

    const s = await h.user('rc2');
    const fallback = await request(h.app).get('/api/v1/jobs/recommended').set(h.auth(s.token));
    expect(fallback.body.data).toHaveLength(2);

    await request(h.app)
      .patch('/api/v1/users/me')
      .set(h.auth(s.token))
      .send({ skills: ['Flutter'] });
    const res = await request(h.app).get('/api/v1/jobs/recommended').set(h.auth(s.token));
    expect(res.body.data.map((j: any) => j.title)).toEqual(['Flutter Developer']);
    expect(res.body.data[0].company.slug).toBe('yassir');
  });
});

describe('applying and the application pipeline', () => {
  it('runs submit → review → withdraw with ownership checks', async () => {
    const r = await recruiterWithCompany('a1', 'yassir');
    const other = await h.user('a2', { role: 'recruiter', companyName: 'Djezzy' });
    const job = await postJob(r.token, r.companyId);
    const amine = await h.user('a3');

    const recruiterApply = await request(h.app).post(`/api/v1/jobs/${job._id}/apply`).set(h.auth(r.token)).send({});
    expect(recruiterApply.status).toBe(403);

    const bad = await request(h.app)
      .post(`/api/v1/jobs/${job._id}/apply`)
      .set(h.auth(amine.token))
      .send({ cvUrl: 'not a url' });
    expect(bad.status).toBe(400);

    const applied = await request(h.app)
      .post(`/api/v1/jobs/${job._id}/apply`)
      .set(h.auth(amine.token))
      .send({ cvUrl: 'https://cdn.work.dz/cv/amine.pdf', coverLetter: 'Salam, I build payment systems.' });
    expect(applied.status).toBe(201);
    expect(applied.body.data.status).toBe('submitted');
    expect(applied.body.data.timeline).toHaveLength(1);
    const appId = applied.body.data._id as string;

    const again = await request(h.app).post(`/api/v1/jobs/${job._id}/apply`).set(h.auth(amine.token)).send({});
    expect(again.status).toBe(409);

    const detail = await request(h.app).get(`/api/v1/jobs/${job._id}`);
    expect(detail.body.data.applicantsCount).toBe(1);

    const mine = await request(h.app).get('/api/v1/jobs/applications').set(h.auth(amine.token));
    expect(mine.body.data[0].job._id).toBe(job._id);

    const received = await request(h.app).get(`/api/v1/jobs/${job._id}/applications`).set(h.auth(r.token));
    expect(received.status).toBe(200);
    expect(received.body.data[0].applicant.handle).toBe('amine_a3');
    expect(received.body.data[0].applicant.passwordHash).toBeUndefined();

    const notMine = await request(h.app).get(`/api/v1/jobs/${job._id}/applications`).set(h.auth(other.token));
    expect(notMine.status).toBe(404);
    const studentView = await request(h.app).get(`/api/v1/jobs/${job._id}/applications`).set(h.auth(amine.token));
    expect(studentView.status).toBe(403);

    const forbidden = await request(h.app)
      .patch(`/api/v1/jobs/applications/${appId}/status`)
      .set(h.auth(other.token))
      .send({ status: 'interview' });
    expect(forbidden.status).toBe(403);

    const invalid = await request(h.app)
      .patch(`/api/v1/jobs/applications/${appId}/status`)
      .set(h.auth(r.token))
      .send({ status: 'hired' });
    expect(invalid.status).toBe(400);

    const moved = await request(h.app)
      .patch(`/api/v1/jobs/applications/${appId}/status`)
      .set(h.auth(r.token))
      .send({ status: 'interview', note: 'Entretien jeudi à Hydra' });
    expect(moved.status).toBe(200);
    expect(moved.body.data.status).toBe('interview');
    expect(moved.body.data.timeline.at(-1)).toMatchObject({ status: 'interview', note: 'Entretien jeudi à Hydra' });

    const missing = await request(h.app)
      .patch(`/api/v1/jobs/applications/${new mongoose.Types.ObjectId()}/status`)
      .set(h.auth(r.token))
      .send({ status: 'offer' });
    expect(missing.status).toBe(404);

    const stolenWithdraw = await request(h.app)
      .post(`/api/v1/jobs/applications/${appId}/withdraw`)
      .set(h.auth(r.token));
    expect(stolenWithdraw.status).toBe(404);

    const withdrawn = await request(h.app).post(`/api/v1/jobs/applications/${appId}/withdraw`).set(h.auth(amine.token));
    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.data.status).toBe('withdrawn');
    expect(withdrawn.body.data.withdrawnAt).toBeTruthy();
  });

  it('cannot apply to a closed or unknown job', async () => {
    const r = await recruiterWithCompany('a4', 'cevital');
    const job = await postJob(r.token, r.companyId);
    await request(h.app).delete(`/api/v1/jobs/${job._id}`).set(h.auth(r.token));
    const s = await h.user('a5');
    expect((await request(h.app).post(`/api/v1/jobs/${job._id}/apply`).set(h.auth(s.token)).send({})).status).toBe(404);
    expect(
      (await request(h.app).post(`/api/v1/jobs/${new mongoose.Types.ObjectId()}/apply`).set(h.auth(s.token)).send({}))
        .status
    ).toBe(404);
  });
});
