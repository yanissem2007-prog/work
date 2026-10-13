import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.RESEND_API_KEY = '';
  process.env.OPENAI_API_KEY = '';
});

const socket = vi.hoisted(() => {
  const emit = vi.fn();
  const to = vi.fn(() => ({ emit }));
  return { emit, to, enabled: true };
});
vi.mock('../../sockets/registry', () => ({
  getIO: () => (socket.enabled ? { to: socket.to } : null),
  setIO: vi.fn()
}));

import { useTestApp } from '../../test/harness';
import { logger } from '../../config/logger';
import { NotificationModel } from '../notifications/notifications.model';
import { awardXp, countKey } from './xp.service';
import { ProfileGameModel, XpEventModel } from './gamification.model';
import { BADGES, levelFromXp, xpToReach } from './catalog';

const h = useTestApp();

const newUserId = () => new mongoose.Types.ObjectId().toString();
const dayKey = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

/** Register through the API and wait for the asynchronous signup award to land. */
async function registered(n: string) {
  const u = await h.user(n);
  await vi.waitFor(async () => {
    expect((await ProfileGameModel.findOne({ userId: u.id }).lean())?.totalXp).toBe(50);
  });
  return u;
}

describe('level curve', () => {
  it('needs 0, 200, 500, 900, 1400 XP for levels 1–5', () => {
    expect([1, 2, 3, 4, 5].map(xpToReach)).toEqual([0, 200, 500, 900, 1400]);
    expect(xpToReach(0)).toBe(0);
  });

  it('reports progress inside the current level', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpInLevel: 0, xpForNext: 200, progress: 0 });
    expect(levelFromXp(350)).toEqual({ level: 2, xpInLevel: 150, xpForNext: 300, progress: 0.5 });
    expect(levelFromXp(899).level).toBe(3);
    expect(levelFromXp(900).level).toBe(4);
  });
});

describe('awardXp', () => {
  it('ignores unknown event types', async () => {
    expect(await awardXp(newUserId(), 'not.an.event' as never)).toBeNull();
  });

  it('awards signup once per life and grants the first-step badge', async () => {
    const userId = newUserId();
    socket.emit.mockClear();
    const first = await awardXp(userId, 'auth.signup');
    expect(first).toEqual({ awarded: 50, totalXp: 50, level: 1, leveledUp: false, newBadges: ['first-step'] });
    expect(await awardXp(userId, 'auth.signup')).toBeNull();

    const profile = await ProfileGameModel.findOne({ userId }).lean();
    expect(profile?.counts).toEqual({ [countKey('auth.signup')]: 1 });
    expect(profile?.streak).toMatchObject({ current: 1, best: 1, lastActiveDay: dayKey() });
    expect(await NotificationModel.findOne({ userId, type: 'badge_unlocked' }).lean()).toMatchObject({
      category: 'system',
      title: 'Badge unlocked: First Step',
      read: false
    });
    expect(socket.to).toHaveBeenCalledWith(`user:${userId}`);
    expect(socket.emit).toHaveBeenCalledWith('notif:push', expect.objectContaining({ event: 'badge' }));
    expect(socket.emit).toHaveBeenCalledWith('xp:awarded', { type: 'auth.signup', xp: 50, totalXp: 50, level: 1 });
  });

  it('stops paying out once the daily cap is reached', async () => {
    const userId = newUserId();
    const results = [];
    for (let i = 0; i < 7; i++) results.push(await awardXp(userId, 'post.create', { postId: `p${i}` }));
    expect(results.slice(0, 6).every((r) => r?.awarded === 5)).toBe(true);
    expect(results[6]).toBeNull();
    expect(results[0]?.newBadges).toEqual(['first-post']);
    expect(results[1]?.newBadges).toEqual([]);
    expect((await ProfileGameModel.findOne({ userId }).lean())?.totalXp).toBe(30);
    expect(await XpEventModel.countDocuments({ userId, type: 'post.create' })).toBe(6);
  });

  it('levels up, notifies the user and pushes a socket event', async () => {
    const userId = newUserId();
    await awardXp(userId, 'auth.signup');
    expect(await awardXp(userId, 'profile.complete')).toMatchObject({ totalXp: 150, level: 1, leveledUp: false });
    socket.emit.mockClear();
    const r = await awardXp(userId, 'community.create');
    expect(r).toMatchObject({ totalXp: 200, level: 2, leveledUp: true, newBadges: ['founder'] });
    expect(await NotificationModel.findOne({ userId, type: 'level_up' }).lean()).toMatchObject({
      category: 'system',
      title: 'Level 2 reached',
      read: false
    });
    expect(socket.emit).toHaveBeenCalledWith('notif:push', { kind: 'gamification', event: 'level-up', level: 2 });
  });

  it('extends a streak from yesterday and unlocks the 7-day badge', async () => {
    const userId = newUserId();
    await ProfileGameModel.create({ userId, streak: { current: 6, best: 6, lastActiveDay: dayKey(-1) } });
    const r = await awardXp(userId, 'job.save');
    expect(r?.newBadges).toContain('streak-7');
    expect((await ProfileGameModel.findOne({ userId }).lean())?.streak).toMatchObject({ current: 7, best: 7 });
  });

  it('resets a broken streak but keeps the best', async () => {
    const userId = newUserId();
    await ProfileGameModel.create({ userId, streak: { current: 12, best: 12, lastActiveDay: dayKey(-3) } });
    await awardXp(userId, 'friend.add');
    expect((await ProfileGameModel.findOne({ userId }).lean())?.streak).toMatchObject({ current: 1, best: 12 });
  });

  it('leaves the streak alone for a second event on the same day', async () => {
    const userId = newUserId();
    await ProfileGameModel.create({ userId, streak: { current: 3, best: 5, lastActiveDay: dayKey() } });
    await awardXp(userId, 'community.join');
    expect((await ProfileGameModel.findOne({ userId }).lean())?.streak).toMatchObject({ current: 3, best: 5 });
  });

  it('does not re-grant a badge the user already owns', async () => {
    const userId = newUserId();
    await awardXp(userId, 'cv.export');
    await ProfileGameModel.updateOne({ userId }, { $push: { badges: { id: 'first-post', awardedAt: new Date() } } });
    const r = await awardXp(userId, 'post.create');
    expect(r?.newBadges).toEqual([]);
  });

  it('works without a socket server', async () => {
    socket.enabled = false;
    try {
      expect((await awardXp(newUserId(), 'job.apply'))?.awarded).toBe(10);
    } finally {
      socket.enabled = true;
    }
  });

  it('swallows storage failures and logs them', async () => {
    const spy = vi.spyOn(XpEventModel, 'create').mockRejectedValueOnce(new Error('disk full'));
    const log = vi.spyOn(logger, 'error');
    expect(await awardXp(newUserId(), 'cv.export')).toBeNull();
    expect(log).toHaveBeenCalledWith(expect.any(Error), 'xp award failed (cv.export)');
    spy.mockRestore();
    log.mockRestore();
  });
});

describe('gamification routes', () => {
  it('GET /me returns the profile, level breakdown and the badge catalogue with ownership', async () => {
    const u = await registered('kader');
    const res = await request(h.app).get('/api/v1/gamification/me').set(h.auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.data.profile.totalXp).toBe(50);
    expect(res.body.data.level).toEqual({ level: 1, xpInLevel: 50, xpForNext: 200, progress: 0.25 });
    expect(res.body.data.badges).toHaveLength(BADGES.length);
    const firstStep = res.body.data.badges.find((b: { id: string }) => b.id === 'first-step');
    expect(firstStep.owned).toBe(true);
    expect(firstStep.awardedAt).toBeTruthy();
    expect(res.body.data.badges.find((b: { id: string }) => b.id === 'level-10').owned).toBe(false);
  });

  it('GET /me creates an empty profile for a user with no XP yet', async () => {
    const u = await registered('nadia');
    await ProfileGameModel.deleteMany({});
    const res = await request(h.app).get('/api/v1/gamification/me').set(h.auth(u.token));
    expect(res.body.data.profile.totalXp).toBe(0);
    expect(res.body.data.level.level).toBe(1);
  });

  it('GET /me requires a token', async () => {
    expect((await request(h.app).get('/api/v1/gamification/me')).status).toBe(401);
  });

  it('GET /badges is public and strips the predicates', async () => {
    const res = await request(h.app).get('/api/v1/gamification/badges');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(BADGES.length);
    expect(res.body.data[0]).toEqual(expect.objectContaining({ id: 'first-step', rarity: expect.any(String) }));
    expect(res.body.data.every((b: Record<string, unknown>) => !('check' in b))).toBe(true);
  });

  it('GET /events lists only my events, newest first', async () => {
    const me = await registered('hamid');
    await registered('other');
    await awardXp(me.id, 'cv.create');
    const res = await request(h.app).get('/api/v1/gamification/events').set(h.auth(me.token));
    expect(res.body.data.map((e: { type: string }) => e.type)).toEqual(['cv.create', 'auth.signup']);
  });

  it('GET /leaderboard ranks by XP, attaches public user info and caps the limit', async () => {
    const a = await registered('rank1');
    const b = await registered('rank2');
    await awardXp(b.id, 'profile.complete');

    const res = await request(h.app).get('/api/v1/gamification/leaderboard?limit=500');
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { rank: number }) => r.rank)).toEqual([1, 2]);
    expect(res.body.data[0]).toMatchObject({ totalXp: 150, level: 1, badges: 1, user: { handle: b.handle } });
    expect(res.body.data[1].user.handle).toBe(a.handle);
    expect(res.body.data[0].user.email).toBeUndefined();

    const one = await request(h.app).get('/api/v1/gamification/leaderboard?limit=1');
    expect(one.body.data).toHaveLength(1);
  });
});
