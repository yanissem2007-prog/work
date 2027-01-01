import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.RESEND_API_KEY = '';
  process.env.OPENAI_API_KEY = '';
});

import { useTestApp } from '../../test/harness';
import { mail } from '../../config/mail';
import { redis } from '../../config/redis';
import { UserModel } from './auth.model';
import { authService } from './auth.service';

const h = useTestApp();

const PASSWORD = 'password123';

function refreshCookie(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  return (raw ?? []).find((c) => c.startsWith('work_rt='))?.split(';')[0] ?? '';
}

/** Capture every outgoing transactional email and return the link token of the last one. */
function captureMail() {
  const spy = vi.spyOn(mail, 'send').mockResolvedValue();
  const lastToken = () => {
    const html = spy.mock.calls.at(-1)?.[0].html ?? '';
    return /token=([\w-]+)/.exec(html)?.[1] ?? '';
  };
  return { spy, lastToken };
}

async function register(n: string, extra: Record<string, unknown> = {}) {
  return request(h.app)
    .post('/api/v1/auth/register')
    .send({
      email: `yacine${n}@work.dz`,
      password: PASSWORD,
      name: 'Yacine Belkacem',
      handle: `yacine_${n}`,
      ...extra
    });
}

const login = (email: string, password = PASSWORD) =>
  request(h.app).post('/api/v1/auth/login').send({ email, password });

afterEach(async () => {
  vi.restoreAllMocks();
  await redis.flushall();
});

describe('register', () => {
  it('sends a verification email and starts the account as pending', async () => {
    const { spy } = captureMail();
    const res = await register('1');
    expect(res.status).toBe(201);
    expect(res.body.data.user.status).toBe('pending');
    expect(res.body.data.user.emailVerified).toBe(false);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'yacine1@work.dz', subject: 'Verify your WORK email' })
    );
  });

  it('requires a company name for recruiters and a university name for universities', async () => {
    captureMail();
    const rec = await register('2', { role: 'recruiter' });
    expect(rec.status).toBe(400);
    expect(rec.body.error.issues[0].path).toEqual(['companyName']);

    const uni = await register('3', { role: 'university' });
    expect(uni.status).toBe(400);
    expect(uni.body.error.issues[0].path).toEqual(['universityName']);

    const ok = await register('4', { role: 'recruiter', companyName: 'Sonatrach Digital' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.user.companyName).toBe('Sonatrach Digital');
  });

  it.each(['admin', 'moderator'] as const)('refuses self-registration as %s', async (role) => {
    captureMail();
    const res = await register(`staff${role}`, { role });
    expect(res.status).toBe(400);
    expect(res.body.error.issues[0].path).toEqual(['role']);
    expect(await UserModel.countDocuments({ role })).toBe(0);
  });

  it.each([
    ['student', {}],
    ['company', { companyName: 'Condor Electronics' }],
    ['university', { universityName: 'USTHB Bab Ezzouar' }]
  ])('allows self-registration as %s', async (role, extra) => {
    captureMail();
    const res = await register(`self${role}`, { role, ...extra });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe(role);
  });

  it('rejects handles with uppercase or symbols', async () => {
    const res = await register('5', { handle: 'Yacine-DZ' });
    expect(res.status).toBe(400);
  });

  it('awards the signup XP, the first-step badge and a badge notification', async () => {
    captureMail();
    const res = await register('6');
    const userId = res.body.data.user.id;
    const { ProfileGameModel, XpEventModel } = await import('../gamification/gamification.model');
    const { NotificationModel } = await import('../notifications/notifications.model');
    await vi.waitFor(async () => {
      const p = await ProfileGameModel.findOne({ userId }).lean();
      expect(p?.totalXp).toBe(50);
      expect(p?.badges.map((b) => b.id)).toContain('first-step');
      expect(await NotificationModel.findOne({ userId, type: 'badge_unlocked' }).lean()).toMatchObject({
        category: 'system',
        title: 'Badge unlocked: First Step'
      });
    });
    expect(await XpEventModel.countDocuments({ userId, type: 'auth.signup' })).toBe(1);
  });
});

describe('login', () => {
  it('matches the email case-insensitively and bumps the login counter', async () => {
    captureMail();
    await register('7');
    const res = await login('YACINE7@WORK.DZ');
    expect(res.status).toBe(200);
    const u = await UserModel.findOne({ email: 'yacine7@work.dz' }).lean();
    expect(u?.loginCount).toBe(1);
    expect(u?.lastLoginAt).toBeInstanceOf(Date);
  });

  it('refuses suspended accounts with 403', async () => {
    captureMail();
    await register('8');
    await UserModel.updateOne({ email: 'yacine8@work.dz' }, { $set: { status: 'suspended' } });
    const res = await login('yacine8@work.dz');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUSPENDED');
  });

  it('refuses password login for an OAuth-only account', async () => {
    await UserModel.create({ email: 'lina@work.dz', name: 'Lina Haddad', handle: 'lina_h', status: 'active' });
    const res = await login('lina@work.dz');
    expect(res.status).toBe(401);
  });
});

describe('refresh rotation and logout', () => {
  it('rotates the refresh token so the previous one cannot be replayed', async () => {
    captureMail();
    const reg = await register('9');
    const first = refreshCookie(reg);
    const r1 = await request(h.app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(r1.status).toBe(200);
    const second = refreshCookie(r1);
    expect(second).not.toBe(first);

    const replay = await request(h.app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(replay.status).toBe(401);
    expect(replay.body.error.message).toBe('Refresh revoked');

    const r2 = await request(h.app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(r2.status).toBe(200);
  });

  it('returns 401 when no refresh cookie is sent', async () => {
    const res = await request(h.app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('NO_REFRESH');
  });

  it('revokes the refresh token on logout and clears the cookie', async () => {
    captureMail();
    const reg = await register('10');
    const cookie = refreshCookie(reg);
    const out = await request(h.app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
    expect(refreshCookie(out)).toBe('work_rt=');
    // An empty cookie is not enough: the site takes any cookie for a session.
    const header = String(out.headers['set-cookie']);
    expect(header).toContain('Expires=Thu, 01 Jan 1970');
    expect(header).not.toContain('Max-Age');

    const after = await request(h.app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(after.status).toBe(401);
  });

  it('treats logout without a cookie or with a forged one as a no-op', async () => {
    expect((await request(h.app).post('/api/v1/auth/logout')).status).toBe(200);
    const forged = await request(h.app).post('/api/v1/auth/logout').set('Cookie', 'work_rt=not.a.jwt');
    expect(forged.status).toBe(200);
  });

  it('rejects an access token signed with the wrong secret', async () => {
    const res = await request(h.app).get('/api/v1/auth/me').set(h.auth('eyJhbGciOiJIUzI1NiJ9.e30.bad'));
    expect(res.status).toBe(401);
  });
});

describe('email verification', () => {
  it('activates the account with the emailed token, once', async () => {
    const { lastToken } = captureMail();
    const reg = await register('11');
    const token = lastToken();
    expect(token.length).toBeGreaterThan(20);

    const res = await request(h.app).post('/api/v1/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.data.emailVerified).toBe(true);
    expect(res.body.data.status).toBe('active');
    expect(res.body.data._id).toBe(reg.body.data.user.id);

    const again = await request(h.app).post('/api/v1/auth/verify-email').send({ token });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('INVALID_TOKEN');
  });

  it('resends a verification link only while unverified', async () => {
    const { spy, lastToken } = captureMail();
    const reg = await register('12');
    const token = reg.body.data.accessToken;

    const resend = await request(h.app).post('/api/v1/auth/resend-verification').set(h.auth(token));
    expect(resend.body.data).toEqual({ sent: true });
    expect(spy).toHaveBeenCalledTimes(2);

    await request(h.app).post('/api/v1/auth/verify-email').send({ token: lastToken() });
    const done = await request(h.app).post('/api/v1/auth/resend-verification').set(h.auth(token));
    expect(done.body.data).toEqual({ alreadyVerified: true });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('returns 404 when resending for a deleted account', async () => {
    captureMail();
    const reg = await register('13');
    await UserModel.deleteOne({ email: 'yacine13@work.dz' });
    const res = await request(h.app).post('/api/v1/auth/resend-verification').set(h.auth(reg.body.data.accessToken));
    expect(res.status).toBe(404);
  });
});

describe('password reset', () => {
  it('does not reveal whether an email exists', async () => {
    const { spy } = captureMail();
    const res = await request(h.app).post('/api/v1/auth/forgot-password').send({ email: 'ghost@work.dz' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ok: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it('resets the password, revokes every session and burns the token', async () => {
    const { spy, lastToken } = captureMail();
    const reg = await register('14');
    const oldCookie = refreshCookie(reg);

    await request(h.app).post('/api/v1/auth/forgot-password').send({ email: 'yacine14@work.dz' });
    expect(spy.mock.calls.at(-1)?.[0].subject).toBe('Reset your WORK password');
    const token = lastToken();

    const reset = await request(h.app).post('/api/v1/auth/reset-password').send({ token, password: 'Dzayer2026!' });
    expect(reset.status).toBe(200);

    expect((await login('yacine14@work.dz')).status).toBe(401);
    expect((await login('yacine14@work.dz', 'Dzayer2026!')).status).toBe(200);
    expect((await request(h.app).post('/api/v1/auth/refresh').set('Cookie', oldCookie)).status).toBe(401);

    const reuse = await request(h.app).post('/api/v1/auth/reset-password').send({ token, password: 'another-pass' });
    expect(reuse.status).toBe(400);
  });

  it('rejects a reset with a too-short new password', async () => {
    const res = await request(h.app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'abcdefghijkl', password: 'short' });
    expect(res.status).toBe(400);
  });
});

describe('change password', () => {
  it('requires the current password', async () => {
    captureMail();
    const reg = await register('15');
    const res = await request(h.app)
      .post('/api/v1/auth/change-password')
      .set(h.auth(reg.body.data.accessToken))
      .send({ currentPassword: 'wrongpass', newPassword: 'Oran-2026-pass' });
    expect(res.status).toBe(401);
    expect((await login('yacine15@work.dz')).status).toBe(200);
  });

  it('changes the password and signs out other devices', async () => {
    captureMail();
    const reg = await register('16');
    const cookie = refreshCookie(reg);
    const res = await request(h.app)
      .post('/api/v1/auth/change-password')
      .set(h.auth(reg.body.data.accessToken))
      .send({ currentPassword: PASSWORD, newPassword: 'Oran-2026-pass' });
    expect(res.status).toBe(200);
    expect((await login('yacine16@work.dz', 'Oran-2026-pass')).status).toBe(200);
    expect((await request(h.app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('tells social-login accounts to use the reset flow instead', async () => {
    const u = await UserModel.create({ email: 'nour@work.dz', name: 'Nour Saidi', handle: 'nour_s', status: 'active' });
    const { accessToken } = await authService.issueTokens(u.id, 'student');
    const res = await request(h.app)
      .post('/api/v1/auth/change-password')
      .set(h.auth(accessToken))
      .send({ currentPassword: 'anything', newPassword: 'Tlemcen-2026' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_PASSWORD');
  });
});
