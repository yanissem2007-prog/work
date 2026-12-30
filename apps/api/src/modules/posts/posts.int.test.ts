import { describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { PostModel } from './posts.model';
import { CommentModel } from './comments.model';
import { FollowModel, ReactionModel } from './interactions.model';
import { NotificationModel } from '../notifications/notifications.model';

const h = useTestApp();
const base = '/api/v1/posts';
const missingId = () => String(new mongoose.Types.ObjectId());

async function post(token: string, content: string, extra: Record<string, unknown> = {}) {
  const res = await request(h.app)
    .post(base)
    .set(h.auth(token))
    .send({ content, ...extra });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; content: string };
}

/** Notifications are fire-and-forget; poll briefly until they land. */
async function waitForNotification(filter: Record<string, unknown>) {
  for (let i = 0; i < 40; i++) {
    const n = await NotificationModel.findOne(filter).lean();
    if (n) return n;
    await new Promise((r) => setTimeout(r, 25));
  }
  return null;
}

describe('auth', () => {
  it('rejects anonymous requests', async () => {
    expect((await request(h.app).get(`${base}/feed`)).status).toBe(401);
    expect((await request(h.app).post(base).send({ content: 'Salam' })).status).toBe(401);
  });
});

describe('create & read', () => {
  it('creates a post, hydrates author and viewer flags', async () => {
    const amine = await h.user('a', { name: 'Amine Benali' });
    const p = await post(amine.token, 'Premier post depuis Alger', {
      tags: ['react'],
      media: [{ url: 'https://cdn.work.dz/p.png', type: 'image', width: 10, height: 10 }]
    });
    expect(p).toMatchObject({
      content: 'Premier post depuis Alger',
      author: { id: amine.id, name: 'Amine Benali' },
      viewer: { liked: false, bookmarked: false }
    });

    const one = await request(h.app).get(`${base}/${p.id}`).set(h.auth(amine.token));
    expect(one.status).toBe(200);
    expect(one.body.data.id).toBe(p.id);
  });

  it('validates the body', async () => {
    const amine = await h.user('a');
    expect((await request(h.app).post(base).set(h.auth(amine.token)).send({ content: '' })).status).toBe(400);
    const tooMuchMedia = Array.from({ length: 5 }, () => ({ url: 'https://cdn.work.dz/x.png', type: 'image' }));
    expect(
      (await request(h.app).post(base).set(h.auth(amine.token)).send({ content: 'x', media: tooMuchMedia })).status
    ).toBe(400);
  });

  it('404s on unknown, malformed or deleted posts', async () => {
    const amine = await h.user('a');
    expect((await request(h.app).get(`${base}/not-an-id`).set(h.auth(amine.token))).status).toBe(404);
    expect((await request(h.app).get(`${base}/${missingId()}`).set(h.auth(amine.token))).status).toBe(404);
    const p = await post(amine.token, 'Bientôt supprimé');
    await request(h.app).delete(`${base}/${p.id}`).set(h.auth(amine.token));
    expect((await request(h.app).get(`${base}/${p.id}`).set(h.auth(amine.token))).status).toBe(404);
  });
});

describe('delete', () => {
  it('only the author can delete', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const p = await post(amine.token, 'A moi');
    expect((await request(h.app).delete(`${base}/${p.id}`).set(h.auth(sara.token))).status).toBe(404);
    expect((await request(h.app).delete(`${base}/${p.id}`).set(h.auth(amine.token))).status).toBe(200);
    expect((await PostModel.findById(p.id).lean())?.deletedAt).toBeTruthy();
  });
});

describe('feeds', () => {
  it('paginates the home feed with a cursor and hides non-public posts', async () => {
    const amine = await h.user('a');
    for (const c of ['un', 'deux', 'trois']) await post(amine.token, c);
    const reader = await h.user('r');
    await post(amine.token, 'privé', { visibility: 'connections' });

    const p1 = await request(h.app).get(`${base}/feed?limit=2`).set(h.auth(reader.token));
    expect(p1.status).toBe(200);
    expect(p1.body.data.map((p: { content: string }) => p.content)).toEqual(['trois', 'deux']);
    expect(p1.body.meta.cursor).toBeTruthy();

    const p2 = await request(h.app)
      .get(`${base}/feed?limit=2&cursor=${encodeURIComponent(p1.body.meta.cursor)}`)
      .set(h.auth(reader.token));
    expect(p2.body.data.map((p: { content: string }) => p.content)).toEqual(['un']);
    expect(p2.body.meta.cursor).toBeUndefined();
  });

  it('following feed only shows followed authors; trending sorts by score', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const yacine = await h.user('y');
    const fromSara = await post(sara.token, 'Sara à Oran');
    await post(yacine.token, 'Yacine à Constantine');
    await FollowModel.create({ followerId: amine.id, followingId: sara.id });
    await PostModel.updateOne({ _id: fromSara.id }, { $set: { trendingScore: 50 } });

    const following = await request(h.app).get(`${base}/feed?scope=following`).set(h.auth(amine.token));
    expect(following.body.data.map((p: { content: string }) => p.content)).toEqual(['Sara à Oran']);

    const trending = await request(h.app).get(`${base}/trending`).set(h.auth(amine.token));
    expect(trending.body.data[0].content).toBe('Sara à Oran');
  });

  it('lists posts by user handle, empty for unknown handles', async () => {
    const amine = await h.user('a');
    await post(amine.token, 'Mon post');
    const res = await request(h.app).get(`${base}/user/${amine.handle}`).set(h.auth(amine.token));
    expect(res.body.data).toHaveLength(1);
    const none = await request(h.app).get(`${base}/user/inconnu`).set(h.auth(amine.token));
    expect(none.body.data).toEqual([]);
  });

  it('recommends friends-of-friends posts, falling back to trending on cold start', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const yacine = await h.user('y');
    await post(yacine.token, 'Post de Yacine');
    await post(amine.token, 'Post de Amine');

    const cold = await request(h.app).get(`${base}/recommended`).set(h.auth(amine.token));
    expect(cold.body.data).toHaveLength(2);

    await FollowModel.create({ followerId: amine.id, followingId: sara.id });
    await FollowModel.create({ followerId: sara.id, followingId: yacine.id });
    const warm = await request(h.app).get(`${base}/recommended`).set(h.auth(amine.token));
    expect(warm.body.data.map((p: { content: string }) => p.content)).toEqual(['Post de Yacine']);
  });
});

describe('likes, bookmarks, reposts', () => {
  it('toggles likes, updates stats and notifies the author once', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const p = await post(amine.token, 'Likez-moi');

    const on = await request(h.app).post(`${base}/${p.id}/like`).set(h.auth(sara.token));
    expect(on.body.data).toEqual({ liked: true });
    expect((await PostModel.findById(p.id).lean())?.stats?.likes).toBe(1);
    expect(await waitForNotification({ userId: amine.id, type: 'like' })).toBeTruthy();

    const off = await request(h.app).post(`${base}/${p.id}/like`).set(h.auth(sara.token));
    expect(off.body.data).toEqual({ liked: false });
    expect((await PostModel.findById(p.id).lean())?.stats?.likes).toBe(0);

    await request(h.app).post(`${base}/${p.id}/like`).set(h.auth(amine.token));
    const view = await request(h.app).get(`${base}/${p.id}`).set(h.auth(amine.token));
    expect(view.body.data.viewer.liked).toBe(true);
  });

  it('refuses to like or bookmark a post that does not exist', async () => {
    const amine = await h.user('a');
    const id = missingId();
    expect((await request(h.app).post(`${base}/${id}/like`).set(h.auth(amine.token))).status).toBe(404);
    expect((await request(h.app).post(`${base}/${id}/bookmark`).set(h.auth(amine.token))).status).toBe(404);
    expect((await request(h.app).post(`${base}/not-an-id/like`).set(h.auth(amine.token))).status).toBe(404);
    expect(await ReactionModel.countDocuments()).toBe(0);
  });

  it('toggles bookmarks and lists them', async () => {
    const amine = await h.user('a');
    const p = await post(amine.token, 'À garder');
    const on = await request(h.app).post(`${base}/${p.id}/bookmark`).set(h.auth(amine.token));
    expect(on.body.data).toEqual({ bookmarked: true });
    const list = await request(h.app).get(`${base}/bookmarks`).set(h.auth(amine.token));
    expect(list.body.data.map((x: { id: string }) => x.id)).toEqual([p.id]);
    expect(list.body.data[0].viewer.bookmarked).toBe(true);

    const off = await request(h.app).post(`${base}/${p.id}/bookmark`).set(h.auth(amine.token));
    expect(off.body.data).toEqual({ bookmarked: false });
    expect((await request(h.app).get(`${base}/bookmarks`).set(h.auth(amine.token))).body.data).toEqual([]);
  });

  it('reposts with and without a quote and counts reposts', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const p = await post(amine.token, 'Original');

    const quoted = await request(h.app)
      .post(`${base}/${p.id}/repost`)
      .set(h.auth(sara.token))
      .send({ quote: 'Très vrai !' });
    expect(quoted.status).toBe(201);
    expect(quoted.body.data.repostOf.content).toBe('Original');

    const plain = await request(h.app).post(`${base}/${p.id}/repost`).set(h.auth(sara.token)).send({});
    expect(plain.status).toBe(201);
    expect((await PostModel.findById(p.id).lean())?.stats?.reposts).toBe(2);

    const tooLong = await request(h.app)
      .post(`${base}/${p.id}/repost`)
      .set(h.auth(sara.token))
      .send({ quote: 'x'.repeat(1001) });
    expect(tooLong.status).toBe(400);
  });

  it('refuses to repost a post that does not exist', async () => {
    const sara = await h.user('s');
    const res = await request(h.app).post(`${base}/${missingId()}/repost`).set(h.auth(sara.token)).send({});
    expect(res.status).toBe(404);
  });
});

describe('comments', () => {
  it('adds, lists and deletes comments, keeping the counter in sync', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s', { name: 'Sara Haddad' });
    const p = await post(amine.token, 'Avis sur Next.js ?');
    const url = `${base}/${p.id}/comments`;

    const c = await request(h.app).post(url).set(h.auth(sara.token)).send({ content: 'Top pour le SSR' });
    expect(c.status).toBe(201);
    expect(c.body.data).toMatchObject({ content: 'Top pour le SSR', parentId: null, author: { name: 'Sara Haddad' } });
    expect(await waitForNotification({ userId: amine.id, type: 'comment' })).toBeTruthy();

    const reply = await request(h.app)
      .post(url)
      .set(h.auth(amine.token))
      .send({ content: 'Merci', parentId: c.body.data.id });
    expect(reply.body.data.parentId).toBe(c.body.data.id);

    const list = await request(h.app).get(url).set(h.auth(amine.token));
    expect(list.body.data).toHaveLength(2);
    expect((await PostModel.findById(p.id).lean())?.stats?.comments).toBe(2);

    expect((await request(h.app).delete(`${url}/${c.body.data.id}`).set(h.auth(amine.token))).status).toBe(200);
    expect((await PostModel.findById(p.id).lean())?.stats?.comments).toBe(2);

    expect((await request(h.app).delete(`${url}/${c.body.data.id}`).set(h.auth(sara.token))).status).toBe(200);
    expect((await PostModel.findById(p.id).lean())?.stats?.comments).toBe(1);
    expect((await request(h.app).get(url).set(h.auth(amine.token))).body.data).toHaveLength(1);
  });

  it('validates comment content', async () => {
    const amine = await h.user('a');
    const p = await post(amine.token, 'x');
    const res = await request(h.app).post(`${base}/${p.id}/comments`).set(h.auth(amine.token)).send({ content: '' });
    expect(res.status).toBe(400);
  });

  it('refuses comments on missing or malformed posts', async () => {
    const amine = await h.user('a');
    const missing = await request(h.app)
      .post(`${base}/${missingId()}/comments`)
      .set(h.auth(amine.token))
      .send({ content: 'Orphelin' });
    expect(missing.status).toBe(404);
    const malformed = await request(h.app)
      .post(`${base}/nope/comments`)
      .set(h.auth(amine.token))
      .send({ content: 'Orphelin' });
    expect(malformed.status).toBe(404);
    expect(await CommentModel.countDocuments()).toBe(0);
  });
});
