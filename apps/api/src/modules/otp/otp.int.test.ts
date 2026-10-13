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

const sent = vi.hoisted(() => [] as Array<{ to: string; name?: string; code: string; minutes: number }>);
vi.mock('./mail.service', () => ({
  sendOtpEmail: vi.fn(async (opts: { to: string; name?: string; code: string; minutes: number }) => {
    sent.push(opts);
  })
}));

import { useTestApp } from '../../test/harness';
import { redis } from '../../config/redis';
import { HttpError } from '../../middleware/error';
import { UserModel } from '../auth/auth.model';
import { OtpModel } from './otp.model';
import { otpService, OTP_CONFIG } from './otp.service';
import { sendOtpEmail } from './mail.service';

const h = useTestApp();

const lastCode = () => sent.at(-1)!.code;
const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

async function expectHttpError(p: Promise<unknown>, status: number, code: string) {
  const err = await p.then(
    () => null,
    (e: unknown) => e
  );
  expect(err).toBeInstanceOf(HttpError);
  expect((err as HttpError).status).toBe(status);
  expect((err as HttpError).code).toBe(code);
}

/** Clear the resend cooldown so the next issue() is allowed immediately. */
const skipCooldown = (userId: string) => redis.del(`otp:cd:${userId}`);

afterEach(async () => {
  sent.length = 0;
  await redis.flushall();
});

describe('otpService.issue', () => {
  it('stores only a bcrypt hash, emails the 6-digit code and sets a 5 minute expiry', async () => {
    const { id } = await h.user('tizi');
    const before = Date.now();
    const r = await otpService.issue({ userId: id, email: 'utizi@work.dz', name: 'Amine tizi', ip: '41.200.1.1' });

    expect(lastCode()).toMatch(/^\d{6}$/);
    expect(sent.at(-1)).toMatchObject({ to: 'utizi@work.dz', name: 'Amine tizi', minutes: 5 });
    expect(r.cooldownSec).toBe(OTP_CONFIG.RESEND_COOLDOWN_SEC);
    expect(r.expiresAt.getTime() - before).toBeGreaterThanOrEqual(5 * 60_000 - 50);

    const doc = await OtpModel.findById(r.otpId).lean();
    expect(doc?.codeHash).not.toContain(lastCode());
    expect(doc?.codeHash).toMatch(/^\$2[aby]\$/);
    expect(doc?.purpose).toBe('login');
    expect(doc?.ip).toBe('41.200.1.1');
  });

  it('enforces the resend cooldown', async () => {
    const { id } = await h.user('blida');
    await otpService.issue({ userId: id, email: 'ublida@work.dz' });
    await expectHttpError(otpService.issue({ userId: id, email: 'ublida@work.dz' }), 429, 'COOLDOWN');
  });

  it('caps codes per hour even when the cooldown is bypassed', async () => {
    const { id } = await h.user('setif');
    for (let i = 0; i < OTP_CONFIG.PER_HOUR_LIMIT; i++) {
      await otpService.issue({ userId: id, email: 'usetif@work.dz' });
      await skipCooldown(id);
    }
    await expectHttpError(otpService.issue({ userId: id, email: 'usetif@work.dz' }), 429, 'RATE_LIMIT');
    expect(await redis.ttl(`otp:rate:${id}`)).toBeGreaterThan(3500);
  });

  it('invalidates the previous unverified code when a new one is issued', async () => {
    const { id } = await h.user('bejaia');
    await otpService.issue({ userId: id, email: 'ubejaia@work.dz' });
    const oldCode = lastCode();
    await skipCooldown(id);
    await otpService.issue({ userId: id, email: 'ubejaia@work.dz' });
    const newCode = lastCode();

    expect(await OtpModel.countDocuments({ userId: id })).toBe(1);
    if (oldCode !== newCode) {
      expect(await otpService.verify({ userId: id, code: oldCode })).toMatchObject({ ok: false });
    }
    expect(await otpService.verify({ userId: id, code: newCode })).toEqual({ ok: true });
  });

  it('does not fail the request when the email cannot be delivered', async () => {
    const { id } = await h.user('annaba');
    vi.mocked(sendOtpEmail).mockRejectedValueOnce(new Error('smtp timeout'));
    const r = await otpService.issue({ userId: id, email: 'uannaba@work.dz' });
    expect(r.otpId).toBeTruthy();
  });
});

describe('otpService.verify', () => {
  it('accepts the right code once and clears the cooldown', async () => {
    const { id } = await h.user('oran');
    await otpService.issue({ userId: id, email: 'uoran@work.dz' });
    expect(await otpService.verify({ userId: id, code: lastCode() })).toEqual({ ok: true });
    expect(await redis.ttl(`otp:cd:${id}`)).toBeLessThan(0);
    await expectHttpError(otpService.verify({ userId: id, code: lastCode() }), 404, 'NOT_FOUND');
  });

  it('counts down the remaining attempts and locks after the maximum', async () => {
    const { id } = await h.user('batna');
    await otpService.issue({ userId: id, email: 'ubatna@work.dz' });
    const code = lastCode();
    const bad = wrongCode(code);

    for (let left = OTP_CONFIG.MAX_ATTEMPTS - 1; left >= 0; left--) {
      expect(await otpService.verify({ userId: id, code: bad })).toEqual({
        ok: false,
        reason: `Wrong code · ${left} attempts left`
      });
    }
    // Even the correct code is refused once locked.
    await expectHttpError(otpService.verify({ userId: id, code }), 423, 'LOCKED');
  });

  it('rejects an expired code', async () => {
    const { id } = await h.user('djelfa');
    const { otpId } = await otpService.issue({ userId: id, email: 'udjelfa@work.dz' });
    await OtpModel.updateOne({ _id: otpId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await expectHttpError(otpService.verify({ userId: id, code: lastCode() }), 410, 'EXPIRED');
  });

  it('keeps purposes separate', async () => {
    const { id } = await h.user('medea');
    await otpService.issue({ userId: id, email: 'umedea@work.dz', purpose: 'sensitive' });
    await expectHttpError(otpService.verify({ userId: id, code: lastCode() }), 404, 'NOT_FOUND');
    expect(await otpService.verify({ userId: id, code: lastCode(), purpose: 'sensitive' })).toEqual({ ok: true });
  });
});

// The OTP router keeps its own limiter (8/min per IP, shared by start/verify/resend)
// even under test, so the HTTP tests below stay within that budget and the last
// one asserts the limiter itself.
describe('OTP login over HTTP', () => {
  it('refuses bad credentials and suspended accounts before sending any code', async () => {
    await h.user('ghardaia');
    const bad = await request(h.app)
      .post('/api/v1/auth/otp/login/start')
      .send({ email: 'ughardaia@work.dz', password: 'wrongpass' });
    expect(bad.status).toBe(401);

    await UserModel.updateOne({ email: 'ughardaia@work.dz' }, { $set: { status: 'suspended' } });
    const suspended = await request(h.app)
      .post('/api/v1/auth/otp/login/start')
      .send({ email: 'ughardaia@work.dz', password: 'password123' });
    expect(suspended.status).toBe(403);
    expect(sent).toHaveLength(0);
  });

  it('runs start → wrong code → right code → session, then refuses an early resend', async () => {
    const { id } = await h.user('constantine');
    const start = await request(h.app)
      .post('/api/v1/auth/otp/login/start')
      .send({ email: 'uconstantine@work.dz', password: 'password123' });
    expect(start.status).toBe(201);
    expect(start.body.data).toMatchObject({
      userId: id,
      emailMasked: 'uc••••••••••@work.dz',
      cooldownSec: 45,
      config: { ttlMin: 5, maxAttempts: 5 }
    });
    expect(start.body.data.accessToken).toBeUndefined();

    const wrong = await request(h.app)
      .post('/api/v1/auth/otp/login/verify')
      .send({ userId: id, code: wrongCode(lastCode()) });
    expect(wrong.status).toBe(200);
    expect(wrong.body.data).toEqual({ ok: false, reason: 'Wrong code · 4 attempts left' });

    const right = await request(h.app).post('/api/v1/auth/otp/login/verify').send({ userId: id, code: lastCode() });
    expect(right.body.data.ok).toBe(true);
    expect(right.body.data.accessToken).toBeTruthy();
    expect(right.body.data.user.passwordHash).toBeUndefined();
    const cookies = right.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('work_rt='))).toBe(true);
    expect((await UserModel.findById(id).lean())?.loginCount).toBe(1);

    await otpService.issue({ userId: id, email: 'uconstantine@work.dz' });
    const resend = await request(h.app).post('/api/v1/auth/otp/resend').send({ userId: id });
    expect(resend.status).toBe(429);
  });

  it('validates the code format and unknown users', async () => {
    const malformed = await request(h.app)
      .post('/api/v1/auth/otp/login/verify')
      .send({ userId: '65f000000000000000000000', code: '12ab' });
    expect(malformed.status).toBe(400);

    const ghost = await request(h.app).post('/api/v1/auth/otp/resend').send({ userId: '65f000000000000000000000' });
    expect(ghost.status).toBe(404);
  });

  it('throttles the OTP endpoints after 8 requests a minute', async () => {
    const res = await request(h.app).post('/api/v1/auth/otp/login/start').send({ email: 'x@work.dz', password: 'p' });
    expect(res.status).toBe(429);
  });
});
