import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { FriendshipModel } from './interactions.model';

const h = useTestApp();
type U = Awaited<ReturnType<typeof h.user>>;
const call = (u: U, method: 'get' | 'post', path: string, body?: object) =>
  request(h.app)[method](`/api/v1/posts${path}`).set(h.auth(u.token)).send(body);
const publish = async (u: U, body: object) => (await call(u, 'post', '', body)).body.data.id as string;

describe('posts shared with connections', () => {
  it('are readable by connections and by nobody else', async () => {
    const [author, friend, other] = [await h.user('a'), await h.user('b'), await h.user('c')];
    await FriendshipModel.create({ requesterId: friend.id, addresseeId: author.id, status: 'accepted' });
    const id = await publish(author, { content: 'Entre nous', visibility: 'connections' });

    for (const [u, status] of [
      [author, 200],
      [friend, 200],
      [other, 404]
    ] as const) {
      expect((await call(u, 'get', `/${id}`)).status).toBe(status);
      expect((await call(u, 'get', '/feed')).body.data).toHaveLength(status === 200 ? 1 : 0);
      expect((await call(u, 'get', `/${id}/comments`)).status).toBe(status);
    }
    expect((await call(other, 'post', `/${id}/like`)).status).toBe(404);
    // A repost would show it to everyone.
    expect((await call(friend, 'post', `/${id}/repost`)).status).toBe(403);
  });
});

it('returns reposts with the original author', async () => {
  const [a, b] = [await h.user('d', { name: 'Sara Bouali' }), await h.user('e')];
  const id = await publish(a, { content: 'Original' });
  await call(b, 'post', `/${id}/repost`);
  const [top] = (await call(b, 'get', '/feed')).body.data;
  expect(top.repostOf).toMatchObject({ id, content: 'Original', author: { name: 'Sara Bouali' } });
});

it('filters by topic and pages "For you" without repeats', async () => {
  const u = await h.user('f');
  for (let i = 0; i < 5; i += 1) await publish(u, { content: `Post ${i}`, topic: i % 2 ? 'career' : 'education' });
  const topic = await call(u, 'get', '/feed?scope=foryou&topic=career');
  expect(topic.body.data).toHaveLength(2);
  expect(topic.body.data[0].reason).toBe('recent');

  const seen: string[] = [];
  let cursor = '';
  do {
    const page = await call(u, 'get', `/feed?scope=foryou&limit=2${cursor && `&cursor=${cursor}`}`);
    seen.push(...page.body.data.map((p: { id: string }) => p.id));
    cursor = page.body.meta?.cursor ?? '';
  } while (cursor);
  expect(new Set(seen).size).toBe(5);
  expect(seen).toHaveLength(5);
  expect((await call(u, 'get', '/feed?topic=cuisine')).status).toBe(400);
});

it('keeps replies one level deep, in their own post', async () => {
  const u = await h.user('g');
  const [id, elsewhere] = [await publish(u, { content: 'A' }), await publish(u, { content: 'B' })];
  const say = (on: string, content: string, parentId?: string) =>
    call(u, 'post', `/${on}/comments`, { content, parentId });
  const root = (await say(id, 'Question')).body.data.id;
  const reply = (await say(id, 'Réponse', root)).body.data;
  expect(reply.parentId).toBe(root);
  expect((await say(id, 'Suite', reply.id)).body.data.parentId).toBe(root);
  expect((await say(elsewhere, 'Perdu', root)).status).toBe(404);
});
