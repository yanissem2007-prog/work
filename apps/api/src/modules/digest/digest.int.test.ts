import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { UserModel } from '../auth/auth.model';
import { ProfileGameModel, XpEventModel } from '../gamification/gamification.model';
import { CoachSessionModel } from '../coach/coach.model';
import { RoadmapModel } from '../roadmap/roadmap.model';
import { EventModel, RsvpModel } from '../events/events.model';
import { NotificationPrefsModel } from '../notifications/notifications.model';
import { JobModel } from '../jobs/jobs.model';
import { CompanyModel } from '../jobs/company.model';

const mail = vi.hoisted(() => ({
  sendMail: vi.fn(async (_msg: { to: string; subject: string; html: string; text?: string }) => undefined)
}));
vi.mock('../otp/mail.service', () => ({ sendMail: mail.sendMail }));
vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => false,
  openai: () => null
}));

const h = useTestApp();
const DAY = 86_400_000;

afterEach(() => {
  mail.sendMail.mockClear();
  delete process.env.RUN_DIGEST_LOOP;
});

/** Waits for the async signup XP award, then pushes it out of the digest week. */
async function settleSignup(userId: string) {
  await vi.waitFor(async () => {
    expect(await ProfileGameModel.exists({ userId })).toBeTruthy();
  });
  await XpEventModel.collection.updateMany(
    { userId: new mongoose.Types.ObjectId(userId) },
    { $set: { createdAt: new Date(Date.now() - 30 * DAY) } }
  );
}

const adminToken = (id: string) => jwt.sign({ sub: id, role: 'admin' }, 'test-access-secret-0123456789');

async function richWeek(userId: string) {
  await UserModel.updateOne({ _id: userId }, { $set: { skills: ['Flutter'] } });
  await settleSignup(userId);
  await ProfileGameModel.updateOne({ userId }, { $set: { level: 4, streak: { current: 6, best: 9 } } });
  await XpEventModel.create([
    { userId, type: 'post.create', xp: 30 },
    { userId, type: 'job.apply', xp: 20 },
    { userId, type: 'old', xp: 999, createdAt: new Date(Date.now() - 30 * DAY) }
  ]);
  await CoachSessionModel.create({
    userId,
    focus: 'career',
    goal: 'Décrocher un stage à Djezzy',
    plan: [
      { id: 's1', title: 'Polish CV for Djezzy', due: new Date(Date.now() + 2 * DAY) },
      { id: 's2', title: 'Done step', due: new Date(Date.now() + DAY), done: true },
      { id: 's3', title: 'Far future', due: new Date(Date.now() + 40 * DAY) }
    ]
  });
  await RoadmapModel.create({
    userId,
    goal: 'Mobile developer',
    phases: [
      {
        id: 'p1',
        title: 'Foundations',
        steps: [
          { id: 'a', title: 'Learn Dart', done: true },
          { id: 'b', title: 'Build a Flutter app' }
        ]
      }
    ]
  });
  const owner = new mongoose.Types.ObjectId();
  const company = await CompanyModel.create({ slug: 'djezzy', name: 'Djezzy', ownerId: owner });
  await JobModel.create({
    companyId: company._id,
    recruiterId: owner,
    title: 'Flutter Intern',
    description: 'Mobile team in Algiers.',
    skills: ['Flutter']
  });
  const ev = await EventModel.create({
    slug: 'gdg-devfest-oran',
    title: 'DevFest Oran <2026>',
    type: 'conference',
    hostType: 'user',
    hostId: owner,
    hostRef: 'User',
    createdBy: owner,
    startsAt: new Date(Date.now() + 3 * DAY),
    endsAt: new Date(Date.now() + 3 * DAY + 3_600_000)
  });
  await RsvpModel.create({ eventId: ev._id, userId, status: 'going' });
}

describe('POST /api/v1/digest/me', () => {
  it('requires authentication', async () => {
    expect((await request(h.app).post('/api/v1/digest/me')).status).toBe(401);
  });

  it('skips users with nothing to report', async () => {
    const { token, id } = await h.user('dg1');
    await settleSignup(id);
    const res = await request(h.app).post('/api/v1/digest/me').set(h.auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ sent: false });
    expect(mail.sendMail).not.toHaveBeenCalled();
  });

  it('composes XP, steps, matches and events into one email', async () => {
    const { token, id } = await h.user('dg2', { name: 'Nour El Houda' });
    await richWeek(id);

    const res = await request(h.app).post('/api/v1/digest/me').set(h.auth(token));
    expect(res.body.data).toEqual({ sent: true });
    expect(mail.sendMail).toHaveBeenCalledTimes(1);
    const msg = mail.sendMail.mock.calls[0][0];
    expect(msg.to).toBe('udg2@work.dz');
    expect(msg.subject).toBe('Your WORK week · Lvl 4 · +50 XP');
    expect(msg.html).toContain('Hey Nour El Houda');
    expect(msg.html).toContain('Polish CV for Djezzy');
    expect(msg.html).toContain('Foundations · Build a Flutter app');
    expect(msg.html).not.toContain('Done step');
    expect(msg.html).not.toContain('Far future');
    expect(msg.html).toContain('Flutter Intern');
    expect(msg.html).toContain('DevFest Oran &lt;2026&gt;');
    expect(msg.html).toContain('/events/gdg-devfest-oran');
    expect(msg.text).toContain('Level 4 · +50 XP · 6-day streak');
  });

  it('honours mute and the digest email preference', async () => {
    const muted = await h.user('dg3');
    await XpEventModel.create({ userId: muted.id, type: 'post.create', xp: 10 });
    await NotificationPrefsModel.create({ userId: muted.id, mutedUntil: new Date(Date.now() + DAY) });
    const r1 = await request(h.app).post('/api/v1/digest/me').set(h.auth(muted.token));
    expect(r1.body.data.sent).toBe(false);

    const optedOut = await h.user('dg4');
    await XpEventModel.create({ userId: optedOut.id, type: 'post.create', xp: 10 });
    await NotificationPrefsModel.create({ userId: optedOut.id, email: { digest: false } });
    const r2 = await request(h.app).post('/api/v1/digest/me').set(h.auth(optedOut.token));
    expect(r2.body.data.sent).toBe(false);
    expect(mail.sendMail).not.toHaveBeenCalled();
  });

  it('returns false for a deleted account', async () => {
    const { sendDigestForUser } = await import('./digest.service');
    expect(await sendDigestForUser(String(new mongoose.Types.ObjectId()))).toBe(false);
  });
});

describe('POST /api/v1/digest/run', () => {
  it('is admin only', async () => {
    const { token } = await h.user('dg5');
    expect((await request(h.app).post('/api/v1/digest/run').set(h.auth(token))).status).toBe(403);
  });

  it('fans out to active users, counting sent, skipped and failures', async () => {
    const a = await h.user('dg6');
    const b = await h.user('dg7');
    const c = await h.user('dg8');
    await h.user('dg9');
    for (const u of [a, b, c]) await settleSignup(u.id);
    await UserModel.updateMany({ _id: { $in: [a.id, b.id, c.id] } }, { $set: { status: 'active' } });
    await XpEventModel.create([
      { userId: a.id, type: 'post.create', xp: 10 },
      { userId: c.id, type: 'post.create', xp: 10 }
    ]);
    mail.sendMail.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('smtp down'));

    const res = await request(h.app)
      .post('/api/v1/digest/run')
      .set(h.auth(adminToken(a.id)));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ sent: 1, skipped: 2 });
    expect(mail.sendMail).toHaveBeenCalledTimes(2);
  });
});

describe('digest loop', () => {
  it('stays off outside production unless explicitly enabled', async () => {
    const { startDigestLoop, stopDigestLoop } = await import('./digest.service');
    const spy = vi.spyOn(global, 'setTimeout');
    startDigestLoop();
    expect(spy).not.toHaveBeenCalled();

    process.env.RUN_DIGEST_LOOP = 'true';
    startDigestLoop();
    startDigestLoop();
    expect(spy).toHaveBeenCalledTimes(1);
    const wait = spy.mock.calls[0][1] as number;
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(7 * DAY);
    stopDigestLoop();
    stopDigestLoop();
    spy.mockRestore();
  });
});
