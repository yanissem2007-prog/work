import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

beforeEach(() => {
  llm.enabled = true;
  llm.create.mockResolvedValue(reply(JSON.stringify(aiPlan)));
});
afterEach(() => {
  llm.create.mockReset();
});

const start = (token: string, body: Record<string, unknown>) =>
  request(h.app).post('/api/v1/coach/sessions').set(h.auth(token)).send(body);

describe('plan generation', () => {
  it('says the AI is missing instead of inventing a plan', async () => {
    llm.enabled = false;
    await expect(
      generatePlan({
        userId: '65f000000000000000000000',
        focus: 'career',
        goal: 'Join Djezzy as a data analyst',
        horizonWeeks: 12,
        language: 'fr'
      })
    ).rejects.toMatchObject({ status: 503 });
    expect(llm.create).not.toHaveBeenCalled();
  });

  it('feeds the user profile to the model and validates its JSON', async () => {
    const { id } = await h.user('coach1');
    await UserModel.updateOne({ _id: id }, { $set: { headline: 'Étudiante USTHB', skills: ['Python', 'SQL'] } });
    const plan = await generatePlan({
      userId: id,
      focus: 'interview',
      goal: 'Pass the Yassir interview loop',
      horizonWeeks: 8,
      language: 'fr'
    });
    expect(plan).toEqual(aiPlan);
    expect(llm.create.mock.calls[0][0].messages[0].content).toContain('French');
    const prompt = llm.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('Interview prep');
    expect(prompt).toContain('Skills: Python, SQL');
    expect(prompt).toContain('Headline: Étudiante USTHB');
    expect(prompt).toContain('HORIZON: 8 weeks');
  });

  it('fails cleanly when the model keeps answering badly', async () => {
    llm.create.mockResolvedValue(reply(JSON.stringify({ summary: 'too short', plan: [], insights: [] })));
    await expect(
      generatePlan({
        userId: '65f000000000000000000000',
        focus: 'tech',
        goal: 'Pick a stack',
        horizonWeeks: 4,
        language: 'en'
      })
    ).rejects.toMatchObject({ status: 502 });
    expect(llm.create).toHaveBeenCalledTimes(2);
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
  it('returns the model answer about what the person wrote', async () => {
    llm.create.mockResolvedValue(reply(JSON.stringify({ insight: '  Send two applications today.  ' })));
    const msg = await generateCheckInInsight({
      goal: 'Land a frontend role in Oran',
      focus: 'career',
      recent: { mood: 'okay', win: 'Finished portfolio' },
      language: 'en'
    });
    expect(msg).toBe('Send two applications today.');
    expect(llm.create.mock.calls[0][0].messages[1].content).toContain('Win this week: Finished portfolio');
  });
});

describe('coach sessions API', () => {
  it('starts a session with a stored, dated plan', async () => {
    const { token, id } = await h.user('sess1');
    const res = await start(token, { focus: 'career', goal: 'Become a PM at Sonelgaz Digital' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ userId: id, focus: 'career', horizonWeeks: 12, status: 'active' });
    expect(res.body.data.plan).toHaveLength(3);
    expect(res.body.data.plan[0]).toEqual(
      expect.objectContaining({ id: expect.any(String), due: expect.any(String), done: false })
    );
    expect(res.body.data.insights).toEqual(aiPlan.insights);
  });

  it('answers 503 and stores nothing without an AI key', async () => {
    llm.enabled = false;
    const { token, id } = await h.user('sess0');
    expect((await start(token, { focus: 'career', goal: 'Become a PM at Sonelgaz' })).status).toBe(503);
    expect(await CoachSessionModel.countDocuments({ userId: id })).toBe(0);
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

    llm.create.mockResolvedValue(reply(JSON.stringify({ insight: 'Draw one system design today.' })));
    const first = await request(h.app).post(url).set(h.auth(token)).send({ mood: 'stuck', block: 'system design' });
    expect(first.status).toBe(201);
    expect(first.body.data).toEqual({ insight: 'Draw one system design today.', count: 1 });

    // The note survives an AI outage.
    llm.enabled = false;
    const second = await request(h.app).post(url).set(h.auth(token)).send({ mood: 'great', win: 'Mock passed' });
    expect(second.body.data).toEqual({ count: 2 });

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
