import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { ProjectIdeaModel } from './projects.model';

const ai = vi.hoisted(() => ({ enabled: false, create: vi.fn() }));
vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => ai.enabled,
  openai: () => (ai.enabled ? { chat: { completions: { create: ai.create } } } : null)
}));

const h = useTestApp();

afterEach(() => {
  ai.enabled = false;
  ai.create.mockReset();
  vi.unstubAllGlobals();
  delete process.env.GITHUB_TOKEN;
});

const repoMeta = {
  description: 'Prayer times API for every Algerian wilaya',
  language: 'TypeScript',
  stargazers_count: 42,
  forks_count: 7,
  topics: ['api', 'algeria', 'prayer-times'],
  homepage: 'https://salat.dz',
  default_branch: 'main',
  pushed_at: '2026-09-01T10:00:00Z',
  html_url: 'https://github.com/yacine-dev/salat-dz'
};

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Routes GitHub API paths to canned responses. */
function stubGitHub(routes: Record<string, [number, unknown]>) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    const path = url.replace('https://api.github.com', '');
    const hit = routes[path];
    return hit ? jsonResponse(hit[0], hit[1]) : jsonResponse(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const readme = Buffer.from('# Salat DZ\n![badge](https://x/b.svg)\n```bash\nnpm i\n```\nHoraires de prière.').toString(
  'base64'
);

async function seedIdea(userId: string, overrides: Record<string, unknown> = {}) {
  return ProjectIdeaModel.create({
    userId,
    kind: 'github',
    title: 'Open data for Algerian universities',
    summary: 'Scrape and publish open datasets.',
    stack: ['Node.js'],
    skills: ['api'],
    ...overrides
  });
}

describe('projects routes', () => {
  it('requires authentication', async () => {
    expect((await request(h.app).get('/api/v1/projects')).status).toBe(401);
    expect((await request(h.app).post('/api/v1/projects/suggest').send({})).status).toBe(401);
  });

  it('suggests stub ideas without an API key, filtered by kind, and stores them', async () => {
    const { token, id } = await h.user('pr1');
    const res = await request(h.app)
      .post('/api/v1/projects/suggest')
      .set(h.auth(token))
      .send({ kinds: ['portfolio'], count: 3 });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveLength(2);
    expect(
      res.body.data.every((i: { kind: string; status: string }) => i.kind === 'portfolio' && i.status === 'suggested')
    ).toBe(true);
    expect(res.body.data[0].color).toBe('oklch(72% 0.2 264)');
    expect(await ProjectIdeaModel.countDocuments({ userId: id })).toBe(2);

    const invalid = await request(h.app).post('/api/v1/projects/suggest').set(h.auth(token)).send({ count: 99 });
    expect(invalid.status).toBe(400);
  });

  it('lists only the caller ideas, with status and kind filters', async () => {
    const me = await h.user('pr2');
    const other = await h.user('pr3');
    await seedIdea(me.id);
    await seedIdea(me.id, { kind: 'startup', status: 'built', title: 'Yassir for tutors' });
    await seedIdea(other.id);

    const all = await request(h.app).get('/api/v1/projects').set(h.auth(me.token));
    expect(all.body.data).toHaveLength(2);
    const built = await request(h.app).get('/api/v1/projects?status=built').set(h.auth(me.token));
    expect(built.body.data.map((i: { title: string }) => i.title)).toEqual(['Yassir for tutors']);
    const gh = await request(h.app).get('/api/v1/projects?kind=github').set(h.auth(me.token));
    expect(gh.body.data).toHaveLength(1);
  });

  it('patches and deletes only owned ideas', async () => {
    const me = await h.user('pr4');
    const other = await h.user('pr5');
    const idea = await seedIdea(me.id);

    const foreign = await request(h.app)
      .patch(`/api/v1/projects/${idea._id}`)
      .set(h.auth(other.token))
      .send({ status: 'saved' });
    expect(foreign.status).toBe(404);

    const bad = await request(h.app)
      .patch(`/api/v1/projects/${idea._id}`)
      .set(h.auth(me.token))
      .send({ repoUrl: 'nope' });
    expect(bad.status).toBe(400);

    const res = await request(h.app)
      .patch(`/api/v1/projects/${idea._id}`)
      .set(h.auth(me.token))
      .send({ status: 'built', demoUrl: 'https://univ-data.dz' });
    expect(res.body.data).toMatchObject({ status: 'built', demoUrl: 'https://univ-data.dz' });

    await request(h.app).delete(`/api/v1/projects/${idea._id}`).set(h.auth(other.token)).expect(200);
    expect(await ProjectIdeaModel.exists({ _id: idea._id })).not.toBeNull();
    await request(h.app).delete(`/api/v1/projects/${idea._id}`).set(h.auth(me.token)).expect(200);
    expect(await ProjectIdeaModel.exists({ _id: idea._id })).toBeNull();
  });

  it('previews a GitHub repo with a cleaned README excerpt', async () => {
    const { token } = await h.user('pr6');
    process.env.GITHUB_TOKEN = 'gh-test-token';
    const fetchMock = stubGitHub({
      '/repos/yacine-dev/salat-dz': [200, repoMeta],
      '/repos/yacine-dev/salat-dz/readme': [200, { content: readme, encoding: 'base64' }]
    });

    const res = await request(h.app)
      .post('/api/v1/projects/github/preview')
      .set(h.auth(token))
      .send({ repo: 'https://github.com/yacine-dev/salat-dz.git' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      owner: 'yacine-dev',
      name: 'salat-dz',
      stars: 42,
      language: 'TypeScript',
      homepage: 'https://salat.dz'
    });
    expect(res.body.data.readmeExcerpt).toBe('# Salat DZ\n\n\nHoraires de prière.');
    const headers = fetchMock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(headers.headers.Authorization).toBe('Bearer gh-test-token');
  });

  it('attaches a repo to an idea and enriches stack and skills', async () => {
    const me = await h.user('pr7');
    const idea = await seedIdea(me.id, { status: 'saved' });
    stubGitHub({ '/repos/yacine-dev/salat-dz': [200, repoMeta] });

    const res = await request(h.app)
      .post(`/api/v1/projects/${idea._id}/github`)
      .set(h.auth(me.token))
      .send({ repo: 'yacine-dev/salat-dz' });
    expect(res.status).toBe(200);
    expect(res.body.data.idea).toMatchObject({
      repoUrl: 'https://github.com/yacine-dev/salat-dz',
      demoUrl: 'https://salat.dz',
      status: 'in_progress',
      stack: ['Node.js', 'TypeScript'],
      skills: ['api', 'algeria', 'prayer-times']
    });
    expect(res.body.data.meta.readmeExcerpt).toBeNull();

    const missing = await request(h.app)
      .post(`/api/v1/projects/${new mongoose.Types.ObjectId()}/github`)
      .set(h.auth(me.token))
      .send({ repo: 'yacine-dev/salat-dz' });
    expect(missing.status).toBe(404);
  });
});

describe('github.service', () => {
  it('parses the supported repo identifiers and rejects garbage', async () => {
    const { parseRepoIdentifier } = await import('./github.service');
    expect(parseRepoIdentifier('github.com/sonelgaz/meter/')).toEqual({ owner: 'sonelgaz', repo: 'meter' });
    expect(parseRepoIdentifier(' owner/repo ')).toEqual({ owner: 'owner', repo: 'repo' });
    expect(() => parseRepoIdentifier('just-a-name')).toThrow('Invalid GitHub repo identifier');
  });

  it('maps GitHub errors to HTTP errors', async () => {
    const { fetchRepoMetadata } = await import('./github.service');
    stubGitHub({ '/repos/a/forbidden': [403, {}], '/repos/a/broken': [500, {}] });
    await expect(fetchRepoMetadata('a/missing')).rejects.toMatchObject({ status: 404 });
    await expect(fetchRepoMetadata('a/forbidden')).rejects.toMatchObject({ status: 429, code: 'RATE_LIMIT' });
    await expect(fetchRepoMetadata('a/broken')).rejects.toMatchObject({ status: 502 });
  });

  it('fills defaults for sparse metadata and utf8 READMEs', async () => {
    const { fetchRepoMetadata } = await import('./github.service');
    stubGitHub({
      '/repos/a/b': [200, { html_url: 'https://github.com/a/b' }],
      '/repos/a/b/readme': [200, { content: 'Plain text readme', encoding: 'utf-8' }]
    });
    const meta = await fetchRepoMetadata('a/b');
    expect(meta).toMatchObject({
      description: null,
      language: null,
      stars: 0,
      forks: 0,
      topics: [],
      homepage: null,
      defaultBranch: 'main',
      readmeExcerpt: 'Plain text readme'
    });
  });
});

describe('projects.service.generateIdeas', () => {
  const llmIdea = (kind: string, title: string) => ({
    kind,
    title,
    summary: 'Concrete and scoped.',
    stack: ['Next.js'],
    skills: ['SSR']
  });

  it('asks the model with the user profile and returns parsed ideas', async () => {
    const { id } = await h.user('pr8');
    const { UserModel } = await import('../auth/auth.model');
    await UserModel.updateOne({ _id: id }, { $set: { skills: ['React', 'Go'], headline: 'Étudiant à USTHB' } });
    ai.enabled = true;
    ai.create.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              ideas: [
                llmIdea('startup', 'Tutoring marketplace for Bac students'),
                llmIdea('github', 'CLI for CCP payments'),
                llmIdea('challenge', 'Build a Darija tokenizer')
              ]
            })
          }
        }
      ]
    });

    const { generateIdeas } = await import('./projects.service');
    const ideas = await generateIdeas({
      userId: id,
      goal: 'Land a job at Yassir',
      kinds: ['startup', 'github'],
      count: 3
    });
    expect(ideas.map((i) => i.title)).toEqual([
      'Tutoring marketplace for Bac students',
      'CLI for CCP payments',
      'Build a Darija tokenizer'
    ]);
    expect(ideas[0]).toMatchObject({ difficulty: 'medium', estimatedWeeks: 2 });
    const prompt = ai.create.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('React, Go');
    expect(prompt).toContain('Land a job at Yassir');
    expect(prompt).toContain('"startup" | "github"');
  });

  it('falls back to the stub batch when the model returns invalid JSON', async () => {
    const { id } = await h.user('pr9');
    ai.enabled = true;
    ai.create.mockResolvedValue({ choices: [{ message: { content: '{"ideas": []}' } }] });
    const { generateIdeas } = await import('./projects.service');
    const ideas = await generateIdeas({ userId: id });
    expect(ideas).toHaveLength(6);
    expect(ideas[0].title).toBe('A multiplayer whiteboard with conflict-free sync');
  });
});
