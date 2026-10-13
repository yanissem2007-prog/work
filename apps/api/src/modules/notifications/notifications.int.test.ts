import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { NotificationModel, NotificationPrefsModel } from './notifications.model';
import { notify } from './notify.service';
import * as registry from '../../sockets/registry';

// Signup XP awards create their own badge notifications asynchronously;
// keep them out so each test sees only the rows it produced.
vi.mock('../gamification/xp.service', () => ({ awardXp: vi.fn(async () => null) }));

const h = useTestApp();
const base = '/api/v1/notifications';
const missingId = () => String(new mongoose.Types.ObjectId());

describe('notify()', () => {
  it('creates a categorised notification and pushes it to the user room', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a');
    const emit = vi.fn();
    const to = vi.fn(() => ({ emit }));
    const spy = vi.spyOn(registry, 'getIO').mockReturnValue({ to } as never);

    await notify({
      userId: sara.id,
      type: 'job_application',
      actorId: amine.id,
      title: 'a postulé',
      target: { kind: 'job', id: missingId() }
    });
    spy.mockRestore();

    const n = await NotificationModel.findOne({ userId: sara.id }).lean();
    expect(n).toMatchObject({ type: 'job_application', category: 'jobs', groupCount: 1, read: false });
    expect(n?.groupKey).toBeUndefined();
    expect(to).toHaveBeenCalledWith(`user:${sara.id}`);
    expect(emit).toHaveBeenCalledWith('notif:push', expect.objectContaining({ type: 'job_application' }));
  });

  it('never notifies the actor themself', async () => {
    const sara = await h.user('s');
    await notify({ userId: sara.id, actorId: sara.id, type: 'like' });
    expect(await NotificationModel.countDocuments()).toBe(0);
  });

  it('groups repeated groupable events on the same target', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a');
    const yacine = await h.user('y');
    const postId = missingId();
    await notify({ userId: sara.id, actorId: amine.id, type: 'like', target: { kind: 'post', id: postId } });
    await notify({ userId: sara.id, actorId: yacine.id, type: 'like', target: { kind: 'post', id: postId } });
    await notify({ userId: sara.id, actorId: yacine.id, type: 'like', target: { kind: 'post', id: missingId() } });

    const rows = await NotificationModel.find({ userId: sara.id }).sort({ groupCount: -1 }).lean();
    expect(rows).toHaveLength(2);
    expect(rows[0].groupCount).toBe(2);
    expect(rows[0].actorIds.map(String).sort()).toEqual([amine.id, yacine.id].sort());
  });

  it('respects global mute and per-type push preferences', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a');
    await NotificationPrefsModel.create({ userId: sara.id, push: { follow: false } });
    await notify({ userId: sara.id, actorId: amine.id, type: 'follow' });
    expect(await NotificationModel.countDocuments()).toBe(0);

    await notify({ userId: sara.id, actorId: amine.id, type: 'comment' });
    expect(await NotificationModel.countDocuments()).toBe(1);

    await NotificationPrefsModel.updateOne(
      { userId: sara.id },
      { $set: { mutedUntil: new Date(Date.now() + 60_000) } }
    );
    await notify({ userId: sara.id, actorId: amine.id, type: 'system' });
    expect(await NotificationModel.countDocuments()).toBe(1);
  });

  it('swallows storage errors instead of throwing to the caller', async () => {
    await expect(notify({ userId: 'not-an-id', type: 'system' })).resolves.toBeUndefined();
  });
});

describe('routes', () => {
  it('rejects anonymous requests', async () => {
    expect((await request(h.app).get(base)).status).toBe(401);
  });

  it('lists notifications with hydrated actors and filters', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a', { name: 'Amine Benali' });
    await notify({ userId: sara.id, actorId: amine.id, type: 'follow' });
    await notify({ userId: sara.id, type: 'job_match', title: 'Nouvelle offre à Alger' });
    await NotificationModel.updateOne({ type: 'job_match' }, { $set: { read: true } });

    const all = await request(h.app).get(base).set(h.auth(sara.token));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    const follow = all.body.data.find((n: { type: string }) => n.type === 'follow');
    expect(follow.actor.name).toBe('Amine Benali');
    expect(follow.actors).toHaveLength(1);

    const social = await request(h.app).get(`${base}?category=jobs`).set(h.auth(sara.token));
    expect(social.body.data.map((n: { type: string }) => n.type)).toEqual(['job_match']);
    const unread = await request(h.app).get(`${base}?unread=true&limit=5`).set(h.auth(sara.token));
    expect(unread.body.data.map((n: { type: string }) => n.type)).toEqual(['follow']);

    const amineList = await request(h.app).get(base).set(h.auth(amine.token));
    expect(amineList.body.data).toEqual([]);
  });

  it('counts unread notifications per category', async () => {
    const sara = await h.user('s');
    await notify({ userId: sara.id, type: 'system' });
    await notify({ userId: sara.id, type: 'message' });
    await notify({ userId: sara.id, type: 'chat_mention' });
    const res = await request(h.app).get(`${base}/counts`).set(h.auth(sara.token));
    expect(res.body.data.total).toBe(3);
    expect(res.body.data.byCategory).toMatchObject({ messages: 2, system: 1, social: 0, jobs: 0 });
  });

  it('marks selected or all notifications as read, only for the owner', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a');
    await notify({ userId: sara.id, type: 'system', title: 'un' });
    await notify({ userId: sara.id, type: 'system', title: 'deux' });
    await notify({ userId: amine.id, type: 'system', title: 'autre' });
    const [first] = await NotificationModel.find({ userId: sara.id, title: 'un' }).lean();

    await request(h.app)
      .patch(`${base}/read`)
      .set(h.auth(sara.token))
      .send({ ids: [String(first._id)] });
    expect(await NotificationModel.countDocuments({ userId: sara.id, read: true })).toBe(1);

    await request(h.app).patch(`${base}/read`).set(h.auth(sara.token)).send({});
    expect(await NotificationModel.countDocuments({ userId: sara.id, read: false })).toBe(0);
    expect(await NotificationModel.countDocuments({ userId: amine.id, read: false })).toBe(1);

    const bad = await request(h.app).patch(`${base}/read`).set(h.auth(sara.token)).send({ ids: 'all' });
    expect(bad.status).toBe(400);
    const badId = await request(h.app)
      .patch(`${base}/read`)
      .set(h.auth(sara.token))
      .send({ ids: ['nope'] });
    expect(badId.status).toBe(400);
  });

  it('updates a single notification and 404s on someone else’s', async () => {
    const sara = await h.user('s');
    const amine = await h.user('a');
    await notify({ userId: sara.id, type: 'system' });
    const n = await NotificationModel.findOne({ userId: sara.id }).lean();

    const res = await request(h.app)
      .patch(`${base}/${n!._id}`)
      .set(h.auth(sara.token))
      .send({ read: true, archived: true });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ read: true, archived: true });

    const foreign = await request(h.app).patch(`${base}/${n!._id}`).set(h.auth(amine.token)).send({ read: false });
    expect(foreign.status).toBe(404);
    expect((await request(h.app).patch(`${base}/${missingId()}`).set(h.auth(sara.token)).send({})).status).toBe(404);
    expect((await request(h.app).patch(`${base}/nope`).set(h.auth(sara.token)).send({})).status).toBe(400);
  });

  it('archives everything on DELETE and hides archived rows', async () => {
    const sara = await h.user('s');
    await notify({ userId: sara.id, type: 'system' });
    expect((await request(h.app).delete(base).set(h.auth(sara.token))).status).toBe(200);
    expect((await request(h.app).get(base).set(h.auth(sara.token))).body.data).toEqual([]);
    expect(await NotificationModel.countDocuments({ archived: true })).toBe(1);
  });

  it('creates default prefs on first read and updates them', async () => {
    const sara = await h.user('s');
    const first = await request(h.app).get(`${base}/prefs`).set(h.auth(sara.token));
    expect(first.status).toBe(200);
    expect(first.body.data.types).toContain('like');
    expect(await NotificationPrefsModel.countDocuments({ userId: sara.id })).toBe(1);
    const again = await request(h.app).get(`${base}/prefs`).set(h.auth(sara.token));
    expect(again.body.data._id).toBe(first.body.data._id);

    const upd = await request(h.app)
      .patch(`${base}/prefs`)
      .set(h.auth(sara.token))
      .send({ push: { like: false }, email: { system: true }, mutedHours: 2 });
    expect(upd.status).toBe(200);
    expect(upd.body.data.push).toEqual({ like: false });
    expect(new Date(upd.body.data.mutedUntil).getTime()).toBeGreaterThan(Date.now());

    const unmute = await request(h.app).patch(`${base}/prefs`).set(h.auth(sara.token)).send({ mutedHours: 0 });
    expect(unmute.body.data.mutedUntil).toBeNull();

    const bad = await request(h.app).patch(`${base}/prefs`).set(h.auth(sara.token)).send({ mutedHours: 9999 });
    expect(bad.status).toBe(400);
  });
});
