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
import { RoadmapModel } from './roadmap.model';
import { generateRoadmap, progressOf } from './roadmap.service';

const h = useTestApp();

const reply = (content: string | undefined) => ({ choices: [{ message: { content } }] });
const phase = (title: string, stepTitles: string[], id?: string) => ({
  ...(id ? { id } : {}),
  title,
  weeks: 3,
  steps: stepTitles.map((t) => ({ title: t, kind: 'skill', durationWeeks: 1 }))
});

const aiRoadmap = {
  title: 'Cloud engineer for Algerian fintech',
  summary: 'From Linux basics to running payments infra.',
  totalWeeks: 20,
  phases: [
    phase('Linux & networking', ['Shell scripting', 'TCP/IP']),
    phase('Containers', ['Docker', 'Compose'], 'kept-phase-id'),
    phase('Kubernetes', ['Deployments', 'Ingress'])
  ],
  finalProject: 'Deploy a CIB/Edahabia payment simulator on k8s',
  careerPaths: ['SRE', 'Platform engineer']
};

afterEach(() => {
  llm.enabled = false;
  llm.create.mockReset();
});

const stepCount = (rm: { phases: Array<{ steps: unknown[] }> }) => rm.phases.reduce((n, p) => n + p.steps.length, 0);

describe('generateRoadmap offline fallback', () => {
  const userId = '65f000000000000000000000';

  it('builds the full-stack track with ids on every phase and step', async () => {
    const rm = await generateRoadmap({ userId, goal: 'Full Stack developer', level: 'beginner' });
    expect(rm.title).toBe('Become a Full Stack developer');
    expect(rm.phases).toHaveLength(5);
    expect(stepCount(rm)).toBe(15);
    const ids = rm.phases.flatMap((p) => [p.id, ...p.steps.map((s) => s.id)]);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(llm.create).not.toHaveBeenCalled();
  });

  it('switches to the data/ML branch', async () => {
    const rm = await generateRoadmap({ userId, goal: 'Data scientist at Sonatrach', level: 'intermediate' });
    expect(rm.title).toBe('Become a Data / ML Engineer');
    expect(rm.phases[0].skills).toContain('Pandas');
    expect(rm.careerPaths).toContain('ML Engineer');
  });

  it('switches to the design branch', async () => {
    const rm = await generateRoadmap({ userId, goal: 'Product design lead', level: 'advanced' });
    expect(rm.title).toBe('Become a Senior Product Designer');
    expect(rm.phases[1].title).toBe('Systems & motion');
  });
});

describe('generateRoadmap with the model', () => {
  it('passes user context, keeps provided ids and fills missing ones', async () => {
    llm.enabled = true;
    const { id } = await h.user('rmai');
    await UserModel.updateOne(
      { _id: id },
      { $set: { skills: ['Bash', 'Python'], headline: 'Sysadmin à Algérie Télécom' } }
    );
    llm.create.mockResolvedValue(reply(JSON.stringify(aiRoadmap)));

    const rm = await generateRoadmap({ userId: id, goal: 'Cloud engineer', level: 'intermediate', hoursPerWeek: 15 });
    const prompt = llm.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('Current skills: Bash, Python');
    expect(prompt).toContain('Hours/week available: 15');
    expect(prompt).toContain('Headline: Sysadmin à Algérie Télécom');

    expect(rm.title).toBe(aiRoadmap.title);
    expect(rm.phases[1].id).toBe('kept-phase-id');
    expect(rm.phases[0].id).toEqual(expect.any(String));
    expect(rm.phases[0].steps[0].id).toEqual(expect.any(String));
    expect(rm.phases[0].skills).toEqual([]);
  });

  it('defaults hours per week and tolerates a user without skills', async () => {
    llm.enabled = true;
    llm.create.mockResolvedValue(reply(JSON.stringify(aiRoadmap)));
    await generateRoadmap({ userId: '65f000000000000000000000', goal: 'Cloud engineer', level: 'beginner' });
    const prompt = llm.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('Hours/week available: 10');
    expect(prompt).toContain('Current skills: —');
  });

  it('falls back to the offline track on invalid JSON or a failed call', async () => {
    llm.enabled = true;
    llm.create.mockResolvedValueOnce(reply('{"title": "only a title"}'));
    expect(
      (await generateRoadmap({ userId: '65f000000000000000000000', goal: 'fullstack dev', level: 'beginner' })).phases
    ).toHaveLength(5);
    llm.create.mockRejectedValueOnce(new Error('timeout'));
    expect(
      (await generateRoadmap({ userId: '65f000000000000000000000', goal: 'AI engineer', level: 'beginner' })).title
    ).toBe('Become a Data / ML Engineer');
    llm.create.mockResolvedValueOnce(reply(undefined));
    expect(
      (await generateRoadmap({ userId: '65f000000000000000000000', goal: 'Mobile dev', level: 'beginner' })).phases
    ).toHaveLength(5);
  });
});

describe('progressOf', () => {
  it('counts done steps across phases and tolerates missing arrays', () => {
    expect(
      progressOf({ phases: [{ steps: [{ done: true }, { done: false }] }, { steps: [{ done: true }] }, {}] })
    ).toEqual({
      stepsTotal: 3,
      stepsDone: 2
    });
    expect(progressOf({})).toEqual({ stepsTotal: 0, stepsDone: 0 });
  });
});

// The generate endpoint keeps a 6/min per-IP limiter, also under test; this block
// stays inside that budget and its last test asserts the limiter.
describe('roadmap API', () => {
  async function seeded(userId: string) {
    const rm = await generateRoadmap({ userId, goal: 'Full stack developer', level: 'beginner' });
    return RoadmapModel.create({
      userId,
      goal: 'Full stack developer',
      level: 'beginner',
      ...rm,
      progress: progressOf(rm)
    });
  }

  it('generates, stores and returns a roadmap with its progress counters', async () => {
    const { token, id } = await h.user('rm1');
    const res = await request(h.app)
      .post('/api/v1/roadmap/generate')
      .set(h.auth(token))
      .send({ goal: 'Full stack developer in Algiers' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ userId: id, level: 'beginner', progress: { stepsTotal: 15, stepsDone: 0 } });
    expect(await RoadmapModel.countDocuments({ userId: id })).toBe(1);
  });

  it('validates the generate payload and requires auth', async () => {
    const { token } = await h.user('rm2');
    const bad = await request(h.app)
      .post('/api/v1/roadmap/generate')
      .set(h.auth(token))
      .send({ goal: 'web', level: 'guru' });
    expect(bad.status).toBe(400);
    expect((await request(h.app).post('/api/v1/roadmap/generate').send({ goal: 'whatever goal' })).status).toBe(401);
  });

  it('lists my roadmaps without the heavy phases and hides other users roadmaps', async () => {
    const me = await h.user('rm3');
    const other = await h.user('rm4');
    const mine = await seeded(me.id);
    await seeded(other.id);

    const list = await request(h.app).get('/api/v1/roadmap').set(h.auth(me.token));
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].phases).toBeUndefined();
    expect(list.body.data[0].progress).toEqual({ stepsTotal: 15, stepsDone: 0 });

    const one = await request(h.app).get(`/api/v1/roadmap/${mine.id}`).set(h.auth(me.token));
    expect(one.body.data.phases).toHaveLength(5);
    expect((await request(h.app).get(`/api/v1/roadmap/${mine.id}`).set(h.auth(other.token))).status).toBe(404);
  });

  it('marks steps done and keeps the counters in sync', async () => {
    const { token, id } = await h.user('rm5');
    const rm = await seeded(id);
    const p = rm.phases[1];
    const url = (stepId: string) => `/api/v1/roadmap/${rm.id}/phases/${p.id}/steps/${stepId}`;

    const done = await request(h.app).patch(url(p.steps[0].id)).set(h.auth(token)).send({ done: true });
    expect(done.status).toBe(200);
    expect(done.body.data.progress).toEqual({ stepsTotal: 15, stepsDone: 1 });
    expect(done.body.data.step).toMatchObject({ done: true, doneAt: expect.any(String) });

    await request(h.app).patch(url(p.steps[1].id)).set(h.auth(token)).send({ done: true });
    const undo = await request(h.app).patch(url(p.steps[0].id)).set(h.auth(token)).send({ done: false });
    expect(undo.body.data.progress.stepsDone).toBe(1);
    expect(undo.body.data.step.doneAt).toBeUndefined();
    expect((await RoadmapModel.findById(rm.id).lean())?.progress).toEqual({ stepsTotal: 15, stepsDone: 1 });

    expect((await request(h.app).patch(url('missing')).set(h.auth(token)).send({ done: true })).status).toBe(404);
    const badPhase = `/api/v1/roadmap/${rm.id}/phases/nope/steps/${p.steps[0].id}`;
    expect((await request(h.app).patch(badPhase).set(h.auth(token)).send({ done: true })).status).toBe(404);
    expect((await request(h.app).patch(url(p.steps[0].id)).set(h.auth(token)).send({})).status).toBe(400);

    const other = await h.user('rm6');
    expect((await request(h.app).patch(url(p.steps[0].id)).set(h.auth(other.token)).send({ done: true })).status).toBe(
      404
    );
  });

  it('deletes only my own roadmap', async () => {
    const me = await h.user('rm7');
    const other = await h.user('rm8');
    const rm = await seeded(me.id);
    await request(h.app).delete(`/api/v1/roadmap/${rm.id}`).set(h.auth(other.token));
    expect(await RoadmapModel.exists({ _id: rm.id })).toBeTruthy();
    expect((await request(h.app).delete(`/api/v1/roadmap/${rm.id}`).set(h.auth(me.token))).status).toBe(200);
    expect(await RoadmapModel.exists({ _id: rm.id })).toBeNull();
  });

  it('throttles generation at 6 requests a minute', async () => {
    const { token } = await h.user('rm9');
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await request(h.app)
        .post('/api/v1/roadmap/generate')
        .set(h.auth(token))
        .send({ goal: 'UX designer path' });
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 6)).toEqual(Array(6).fill(201));
    expect(statuses.at(-1)).toBe(429);
  });
});
