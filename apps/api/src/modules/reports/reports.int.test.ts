import { describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { UserModel } from '../auth/auth.model';
import { PostModel } from '../posts/posts.model';
import { ReportModel } from './reports.model';

const h = useTestApp();
const url = '/api/v1/reports';

async function moderator() {
  const m = await h.user('mod');
  await UserModel.updateOne({ _id: m.id }, { $set: { role: 'moderator' } });
  const res = await request(h.app).post('/api/v1/auth/login').send({ email: 'umod@work.dz', password: 'password123' });
  return res.body.data.accessToken as string;
}
const makePost = (authorId: string) => PostModel.create({ authorId, content: 'Gagnez 10 000 DA par jour !' });

describe('reporting', () => {
  it('counts one report per person, whatever the number of clicks', async () => {
    const [author, reader] = [await h.user('a'), await h.user('b')];
    const target = await makePost(author.id);
    const send = (reason: string) =>
      request(h.app).post(url).set(h.auth(reader.token)).send({ kind: 'post', targetId: target.id, reason });
    expect((await send('spam')).status).toBe(201);
    expect((await send('scam')).status).toBe(201);
    expect((await ReportModel.find().lean()).map((r) => r.reason)).toEqual(['scam']);
  });

  it('checks that the item exists and that the reader is signed in', async () => {
    const { token } = await h.user('c');
    const body = { kind: 'post', targetId: new mongoose.Types.ObjectId().toString(), reason: 'spam' };
    expect((await request(h.app).post(url).set(h.auth(token)).send(body)).status).toBe(404);
    expect((await request(h.app).post(url).send(body)).status).toBe(401);
  });

  it('is handled by moderators only, and one decision settles every report', async () => {
    const [author, one, two] = [await h.user('d'), await h.user('e'), await h.user('f')];
    const target = await makePost(author.id);
    for (const u of [one, two]) {
      await request(h.app).post(url).set(h.auth(u.token)).send({ kind: 'post', targetId: target.id, reason: 'scam' });
    }
    expect((await request(h.app).get(url).set(h.auth(one.token))).status).toBe(403);

    const mod = await moderator();
    const queue = await request(h.app).get(url).set(h.auth(mod));
    expect(queue.body.data).toHaveLength(2);
    expect(queue.body.data[0].preview).toContain('10 000 DA');

    const decision = await request(h.app)
      .patch(`${url}/${queue.body.data[0]._id}`)
      .set(h.auth(mod))
      .send({ action: 'remove' });
    expect(decision.body.data.settled).toBe(2);
    expect((await PostModel.findById(target.id).lean())?.deletedAt).toBeTruthy();
    expect((await request(h.app).get(url).set(h.auth(mod))).body.data).toEqual([]);
  });
});
