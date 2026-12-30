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

beforeEach(() => {
  llm.enabled = true;
  llm.create.mockResolvedValue(reply(JSON.stringify(aiRoadmap)));
});
afterEach(() => {
  llm.create.mockReset();
});

describe('generateRoadmap', () => {
  const nobody = '65f000000000000000000000';

  it('says the AI is missing instead of returning a ready-made roadmap', async () => {
    llm.enabled = false;
    await expect(
      generateRoadmap({ userId: nobody, goal: 'Data scientist', level: 'beginner', language: 'en' })
    ).rejects.toMatchObject({ status: 503 });
    expect(llm.create).not.toHaveBeenCalled();
  });

  it('passes user context, keeps provided ids and fills missing ones', async () => {
    const { id } = await h.user('rmai');
    await UserModel.updateOne(
      { _id: id },
      { $set: { skills: ['Bash', 'Python'], headline: 'Sysadmin à Algérie Télécom' } }
    );

    const rm = await generateRoadmap({
      userId: id,
      goal: 'Cloud engineer',
      level: 'intermediate',
      hoursPerWeek: 15,
      language: 'fr'
    });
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
    await generateRoadmap({ userId: nobody, goal: 'Cloud engineer', level: 'beginner', language: 'en' });
    const prompt = llm.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('Hours/week available: 10');
    expect(prompt).toContain('Current skills: —');
  });

  it('fails cleanly on invalid JSON', async () => {
    llm.create.mockResolvedValue(reply('{"title": "only a title"}'));
    await expect(
      generateRoadmap({ userId: nobody, goal: 'fullstack dev', level: 'beginner', language: 'en' })
    ).rejects.toMatchObject({ status: 502 });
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

describe('roadmap API', () => {
  async function seeded(userId: string) {
    const rm = await generateRoadmap({ userId, goal: 'Full stack developer', level: 'beginner', language: 'en' });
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
    expect(res.body.data).toMatchObject({ userId: id, level: 'beginner', progress: { stepsTotal: 6, stepsDone: 0 } });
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
    expect(list.body.data[0].progress).toEqual({ stepsTotal: 6, stepsDone: 0 });

    const one = await request(h.app).get(`/api/v1/roadmap/${mine.id}`).set(h.auth(me.token));
    expect(one.body.data.phases).toHaveLength(3);
    expect((await request(h.app).get(`/api/v1/roadmap/${mine.id}`).set(h.auth(other.token))).status).toBe(404);
  });

  it('marks steps done and keeps the counters in sync', async () => {
    const { token, id } = await h.user('rm5');
    const rm = await seeded(id);
    const p = rm.phases[1];
    const url = (stepId: string) => `/api/v1/roadmap/${rm.id}/phases/${p.id}/steps/${stepId}`;

    const done = await request(h.app).patch(url(p.steps[0].id)).set(h.auth(token)).send({ done: true });
    expect(done.status).toBe(200);
    expect(done.body.data.progress).toEqual({ stepsTotal: 6, stepsDone: 1 });
    expect(done.body.data.step).toMatchObject({ done: true, doneAt: expect.any(String) });

    await request(h.app).patch(url(p.steps[1].id)).set(h.auth(token)).send({ done: true });
    const undo = await request(h.app).patch(url(p.steps[0].id)).set(h.auth(token)).send({ done: false });
    expect(undo.body.data.progress.stepsDone).toBe(1);
    expect(undo.body.data.step.doneAt).toBeUndefined();
    expect((await RoadmapModel.findById(rm.id).lean())?.progress).toEqual({ stepsTotal: 6, stepsDone: 1 });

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
