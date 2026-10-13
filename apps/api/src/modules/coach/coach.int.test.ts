import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.RESEND_API_KEY = '';
});

const llm = vi.hoisted(() => ({ enabled: false, create: vi.fn() }));
vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => llm.enabled,
  openai: () => ({ chat: { completions: { create: llm.create } } })
}));

import { useTestApp } from '../../test/harness';
import { UserModel } from '../auth/auth.model';
import { CoachSessionModel } from './coach.model';
import { addIds, generateCheckInInsight, generatePlan, nextDueAt } from './coach.service';

const h = useTestApp();

const reply = (content: string | undefined) => ({ choices: [{ message: { content } }] });

const aiPlan = {
  summary: 'Become a backend engineer at Yassir within six months.',
  plan: [
    { title: 'Master Node streams', action: 'Build a CSV importer for wilaya data', weekOffset: 1 },
    { title: 'Ship a REST API', action: 'Deploy a bus-schedule API for ETUSA', weekOffset: 3 },
    { title: 'Mock interviews', action: 'Two sessions a week', weekOffset: 6 }
  ],
  insights: ['Algiers startups hire on portfolios.']
};

afterEach(() => {
  llm.enabled = false;
  llm.create.mockReset();
});

const start = (token: string, body: Record<string, unknown>) =>
  request(h.app).post('/api/v1/coach/sessions').set(h.auth(token)).send(body);

describe('plan generation', () => {
  it('uses the offline seven-step plan when no AI key is configured', async () => {
    const plan = await generatePlan({
      userId: 'x',
      focus: 'career',
      goal: 'Join Djezzy as a data analyst',
      horizonWeeks: 12
    });
    expect(plan.plan).toHaveLength(7);
    expect(plan.summary).toContain('"Join Djezzy as a data analyst"');
    expect(llm.create).not.toHaveBeenCalled();
  });

  it('feeds the user profile to the model and validates its JSON', async () => {
    llm.enabled = true;
    const { id } = await h.user('coach1');
    await UserModel.updateOne({ _id: id }, { $set: { headline: 'Étudiante USTHB', skills: ['Python', 'SQL'] } });
    llm.create.mockResolvedValue(reply(JSON.stringify(aiPlan)));

    const plan = await generatePlan({
      userId: id,
      focus: 'interview',
      goal: 'Pass the Yassir interview loop',
      horizonWeeks: 8
    });
    expect(plan).toEqual(aiPlan);
    const prompt = llm.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('Interview prep');
    expect(prompt).toContain('Skills: Python, SQL');
    expect(prompt).toContain('Headline: Étudiante USTHB');
    expect(prompt).toContain('HORIZON: 8 weeks');
  });

  it('falls back to the offline plan when the model returns an invalid shape', async () => {
    llm.enabled = true;
    llm.create.mockResolvedValue(reply(JSON.stringify({ summary: 'too short', plan: [], insights: [] })));
    const plan = await generatePlan({
      userId: '65f000000000000000000000',
      focus: 'tech',
      goal: 'Pick a stack',
      horizonWeeks: 4
    });
    expect(plan.plan).toHaveLength(7);
  });

  it('falls back to the offline plan when the model call fails', async () => {
    llm.enabled = true;
    llm.create.mockRejectedValue(new Error('ECONNRESET'));
    const plan = await generatePlan({
      userId: '65f000000000000000000000',
      focus: 'learning',
      goal: 'Learn Go',
      horizonWeeks: 4
    });
    expect(plan.insights).toHaveLength(3);
  });

  it('assigns unique ids and due dates week by week', () => {
    const base = new Date('2026-03-01T00:00:00Z');
    expect(nextDueAt(2, base).toISOString()).toBe('2026-03-15T00:00:00.000Z');
    const withIds = addIds(aiPlan) as { plan: Array<{ id: string; due: Date; done: boolean }> };
    const ids = new Set(withIds.plan.map((s) => s.id));
    expect(ids.size).toBe(3);
    expect(withIds.plan.every((s) => s.done === false)).toBe(true);
    expect(withIds.plan[1].due.getTime() - withIds.plan[0].due.getTime()).toBe(2 * 7 * 86_400_000);
  });
});

describe('check-in insight', () => {
  const goal = 'Land a frontend role in Oran';

  it('targets the blocker first when offline', async () => {
    const msg = await generateCheckInInsight({
      goal,
      focus: 'career',
      recent: { mood: 'stuck', block: 'CV rejected' }
    });
    expect(msg).toContain('"CV rejected"');
  });

  it('celebrates a great week and nudges otherwise', async () => {
    expect(await generateCheckInInsight({ goal, focus: 'career', recent: { mood: 'great' } })).toMatch(/momentum/);
    expect(await generateCheckInInsight({ goal, focus: 'career', recent: { mood: 'okay' } })).toMatch(/under an hour/);
  });

  it('returns the trimmed model answer when AI is on', async () => {
    llm.enabled = true;
    llm.create.mockResolvedValue(reply('  Send two applications to Ooredoo today. You are close!  '));
    const msg = await generateCheckInInsight({
      goal,
      focus: 'career',
      recent: { mood: 'okay', win: 'Finished portfolio' }
    });
    expect(msg).toBe('Send two applications to Ooredoo today. You are close!');
    expect(llm.create.mock.calls[0][0].messages[1].content).toContain('Win this week: Finished portfolio');
  });

  it('uses the default insight when the model returns nothing or fails', async () => {
    llm.enabled = true;
    llm.create.mockResolvedValueOnce(reply(undefined));
    expect(await generateCheckInInsight({ goal, focus: 'career', recent: {} })).toMatch(/under an hour/);
    llm.create.mockRejectedValueOnce(new Error('429'));
    expect(await generateCheckInInsight({ goal, focus: 'career', recent: { block: 'time' } })).toContain('"time"');
  });
});

describe('coach sessions API', () => {
  it('starts a session with a stored, dated plan', async () => {
    const { token, id } = await h.user('sess1');
    const res = await start(token, { focus: 'career', goal: 'Become a PM at Sonelgaz Digital' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ userId: id, focus: 'career', horizonWeeks: 12, status: 'active' });
    expect(res.body.data.plan).toHaveLength(7);
    expect(res.body.data.plan[0]).toEqual(
      expect.objectContaining({ id: expect.any(String), due: expect.any(String), done: false })
    );
    expect(res.body.data.insights).toHaveLength(3);
  });

  it('validates the focus, goal length and horizon', async () => {
    const { token } = await h.user('sess2');
    expect((await start(token, { focus: 'astrology', goal: 'Read the stars' })).status).toBe(400);
    expect((await start(token, { focus: 'career', goal: 'job' })).status).toBe(400);
    expect((await start(token, { focus: 'career', goal: 'A real goal here', horizonWeeks: 1 })).status).toBe(400);
    expect((await request(h.app).post('/api/v1/coach/sessions').send({})).status).toBe(401);
  });

  it('lists and fetches only my own sessions', async () => {
    const me = await h.user('sess3');
    const other = await h.user('sess4');
    const mine = await start(me.token, { focus: 'learning', goal: 'Learn Rust in Constantine' });
    await start(other.token, { focus: 'profile', goal: 'Polish my LinkedIn profile' });

    const list = await request(h.app).get('/api/v1/coach/sessions').set(h.auth(me.token));
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].goal).toBe('Learn Rust in Constantine');

    const one = await request(h.app).get(`/api/v1/coach/sessions/${mine.body.data._id}`).set(h.auth(me.token));
    expect(one.status).toBe(200);
    const stolen = await request(h.app).get(`/api/v1/coach/sessions/${mine.body.data._id}`).set(h.auth(other.token));
    expect(stolen.status).toBe(404);
  });

  it('ticks plan steps on and off', async () => {
    const { token } = await h.user('sess5');
    const s = await start(token, { focus: 'career', goal: 'Freelance from Tlemcen' });
    const stepId = s.body.data.plan[2].id;
    const url = `/api/v1/coach/sessions/${s.body.data._id}/plan/${stepId}`;

    expect((await request(h.app).patch(url).set(h.auth(token)).send({ done: true })).status).toBe(200);
    let stored = await CoachSessionModel.findById(s.body.data._id).lean();
    expect(stored?.plan[2]).toMatchObject({ done: true, doneAt: expect.any(Date) });

    await request(h.app).patch(url).set(h.auth(token)).send({ done: false });
    stored = await CoachSessionModel.findById(s.body.data._id).lean();
    expect(stored?.plan[2].done).toBe(false);
    expect(stored?.plan[2].doneAt).toBeUndefined();

    expect((await request(h.app).patch(url).set(h.auth(token)).send({ done: 'yes' })).status).toBe(400);
    const badStep = `/api/v1/coach/sessions/${s.body.data._id}/plan/nope`;
    expect((await request(h.app).patch(badStep).set(h.auth(token)).send({ done: true })).status).toBe(404);
    const other = await h.user('sess6');
    expect((await request(h.app).patch(url).set(h.auth(other.token)).send({ done: true })).status).toBe(404);
  });

  it('records check-ins with an insight', async () => {
    const { token } = await h.user('sess7');
    const s = await start(token, { focus: 'interview', goal: 'Pass the Ooredoo interview' });
    const url = `/api/v1/coach/sessions/${s.body.data._id}/check-in`;

    const first = await request(h.app).post(url).set(h.auth(token)).send({ mood: 'stuck', block: 'system design' });
    expect(first.status).toBe(201);
    expect(first.body.data).toEqual({ insight: expect.stringContaining('system design'), count: 1 });

    const second = await request(h.app).post(url).set(h.auth(token)).send({ mood: 'great', win: 'Mock passed' });
    expect(second.body.data.count).toBe(2);

    expect((await request(h.app).post(url).set(h.auth(token)).send({ mood: 'angry' })).status).toBe(400);
    const missing = '/api/v1/coach/sessions/65f000000000000000000000/check-in';
    expect((await request(h.app).post(missing).set(h.auth(token)).send({ mood: 'okay' })).status).toBe(404);
  });

  it('completes only my own session', async () => {
    const me = await h.user('sess8');
    const other = await h.user('sess9');
    const s = await start(me.token, { focus: 'tech', goal: 'Choose between Flutter and React Native' });
    const url = `/api/v1/coach/sessions/${s.body.data._id}/complete`;

    await request(h.app).post(url).set(h.auth(other.token));
    expect((await CoachSessionModel.findById(s.body.data._id).lean())?.status).toBe('active');

    expect((await request(h.app).post(url).set(h.auth(me.token))).status).toBe(200);
    const done = await CoachSessionModel.findById(s.body.data._id).lean();
    expect(done?.status).toBe('completed');
    expect(done?.completedAt).toBeInstanceOf(Date);
  });
});
