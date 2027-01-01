import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { env } from '../../config/env';
import { UserModel } from '../auth/auth.model';
import { CompanyModel } from '../jobs/company.model';
import { JobModel } from '../jobs/jobs.model';
import { AiUsageModel } from './usage.model';

const ai = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('./services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => true,
  openai: () => ({ chat: { completions: { create: ai.create } }, embeddings: { create: vi.fn() } })
}));

const h = useTestApp();
const dailyLimit = env.AI_DAILY_LIMIT;
afterEach(() => {
  ai.create.mockReset();
  env.AI_DAILY_LIMIT = dailyLimit;
});

type Method = 'get' | 'post' | 'put' | 'delete';
const call = (token: string, method: Method, path: string, body?: object) =>
  request(h.app)[method](`/api/v1/ai${path}`).set(h.auth(token)).send(body);

const says = (value: object) =>
  ai.create.mockResolvedValue({
    choices: [{ message: { content: JSON.stringify(value) } }],
    usage: { prompt_tokens: 100, completion_tokens: 40 }
  });
const gap = { summary: 'Presque.', strengths: ['React'], gaps: [] };
const reading = {
  title: 'Comptable',
  summary: 'Un poste à Oran.',
  mustHave: ['Accounting', 'Excel'],
  niceToHave: [],
  duties: [],
  warnings: [],
  questions: []
};

describe('daily allowance', () => {
  it('counts requests and tokens, and stops at the limit even in parallel', async () => {
    env.AI_DAILY_LIMIT = 3;
    says(gap);
    const { token, id } = await h.user('q1');
    const ask = () => call(token, 'post', '/studio/skill-gap', { role: 'Développeur' });
    const codes = (await Promise.all([ask(), ask(), ask(), ask(), ask()])).map((r) => r.status).sort();
    expect(codes).toEqual([200, 200, 200, 429, 429]);
    expect((await ask()).body.error.code).toBe('AI_DAILY_LIMIT');
    expect((await call(token, 'get', '/usage')).body.data).toEqual({ used: 3, limit: 3 });
    expect(await AiUsageModel.findOne({ userId: id }).lean()).toMatchObject({ tokensIn: 300, tokensOut: 120 });
  });

  it('shows site totals to moderators only', async () => {
    says(gap);
    const { token, id } = await h.user('q2');
    await call(token, 'post', '/studio/skill-gap', { role: 'Développeur' });
    expect((await call(token, 'get', '/usage/summary')).status).toBe(403);
    await UserModel.updateOne({ _id: id }, { $set: { role: 'moderator' } });
    const login = await request(h.app)
      .post('/api/v1/auth/login')
      .send({ email: 'uq2@work.dz', password: 'password123' });
    const [day] = (await call(login.body.data.accessToken, 'get', '/usage/summary')).body.data;
    expect(day).toMatchObject({ requests: 1, members: 1, tokensIn: 100, tokensOut: 40 });
  });
});

describe('privacy', () => {
  it('keeps the profile away from the AI once it is turned off', async () => {
    const { token, id } = await h.user('p1');
    await UserModel.updateOne({ _id: id }, { $set: { headline: 'Secret headline', skills: ['Excel'] } });
    const prompt = () => JSON.stringify(ai.create.mock.calls.at(-1)![0].messages);

    says(gap);
    await call(token, 'post', '/studio/skill-gap', { role: 'Comptable' });
    expect(prompt()).toContain('Secret headline');

    expect((await call(token, 'get', '/settings')).body.data).toEqual({ readProfile: true, saveChats: true });
    await call(token, 'put', '/settings', { readProfile: false, saveChats: true });
    await call(token, 'post', '/studio/skill-gap', { role: 'Comptable' });
    expect(prompt()).not.toContain('Secret headline');

    says(reading);
    const read = await call(token, 'post', '/studio/job-analysis', { text: 'Offre de comptable à Oran. '.repeat(8) });
    expect(read.body.data.mustHave).toEqual([
      { name: 'Accounting', known: null },
      { name: 'Excel', known: null }
    ]);

    ai.create.mockImplementation(async () =>
      (async function* () {
        yield { choices: [{ delta: { content: 'Bonjour' } }] };
      })()
    );
    await call(token, 'post', '/chat', { messages: [{ role: 'user', content: 'Salut' }] });
    const sent = ai.create.mock.calls.at(-1)![0];
    expect(JSON.stringify(sent.messages)).not.toContain('Secret headline');
    expect(sent.tools.map((t: { function: { name: string } }) => t.function.name)).toEqual(['recommendJobs']);
  });
});

describe('studio tools', () => {
  it('compares a pasted job with the profile, across languages', async () => {
    const { token, id } = await h.user('j1');
    await UserModel.updateOne({ _id: id }, { $set: { skills: ['Comptabilité'] } });
    says(reading);
    const res = await call(token, 'post', '/studio/job-analysis', { text: 'Offre de comptable à Oran. '.repeat(8) });
    expect(res.body.data.mustHave).toEqual([
      { name: 'Accounting', known: true },
      { name: 'Excel', known: false }
    ]);
    expect((await call(token, 'post', '/studio/job-analysis', { text: 'court' })).status).toBe(400);
  });

  it('counts what open jobs ask for itself', async () => {
    const { token, id } = await h.user('j2');
    const company = await CompanyModel.create({ slug: 'atelier', name: 'Atelier', ownerId: id });
    for (const skills of [['JS', 'Docker'], ['JavaScript']]) {
      await JobModel.create({
        companyId: company._id,
        recruiterId: id,
        title: 'Développeur web',
        description: 'Une description assez longue.',
        skills
      });
    }
    says(gap);
    const res = await call(token, 'post', '/studio/skill-gap', { role: 'developpeur' });
    expect(res.body.data.demand.jobs).toBe(2);
    expect(res.body.data.demand.skills.map((s: { jobs: number }) => s.jobs)).toEqual([2, 1]);
  });
});

describe('conversations', () => {
  const messages = [
    { role: 'user', content: 'Comment négocier ?' },
    { role: 'assistant', content: 'Prépare un chiffre.' }
  ];

  it('are saved, found again, private and deletable', async () => {
    const [me, other] = [await h.user('c1'), await h.user('c2')];
    const { _id } = (await call(me.token, 'post', '/conversations', { messages })).body.data;
    await call(me.token, 'put', `/conversations/${_id}`, { messages: [...messages, ...messages] });
    expect((await call(me.token, 'get', `/conversations/${_id}`)).body.data.messages).toHaveLength(4);
    expect((await call(me.token, 'get', '/conversations')).body.data[0].title).toBe('Comment négocier ?');

    expect((await call(other.token, 'get', `/conversations/${_id}`)).status).toBe(404);
    expect((await call(other.token, 'put', `/conversations/${_id}`, { messages })).status).toBe(404);
    await call(other.token, 'delete', `/conversations/${_id}`);
    expect((await call(me.token, 'get', '/conversations')).body.data).toHaveLength(1);

    expect((await call(me.token, 'delete', '/conversations')).body.data.deleted).toBe(1);
    expect((await call(me.token, 'get', '/conversations')).body.data).toEqual([]);
  });

  it('are not kept when the member says so', async () => {
    const { token } = await h.user('c3');
    await call(token, 'put', '/settings', { readProfile: true, saveChats: false });
    expect((await call(token, 'post', '/conversations', { messages })).body.error.code).toBe('NOT_SAVED');
  });
});
