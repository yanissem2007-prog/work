import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/work-test';
  process.env.REDIS_URL = 'redis://cache.work.dz:6379';
  process.env.RESEND_API_KEY = '';
  process.env.SENTRY_DSN = '';
  process.env.RUN_DIGEST_LOOP = '';
});

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@sentry/node', () => sentry);

const bull = vi.hoisted(() => ({
  queue: {
    upsertJobScheduler: vi.fn(async () => undefined),
    removeJobScheduler: vi.fn(async () => undefined),
    add: vi.fn(async () => undefined),
    on: vi.fn(),
    close: vi.fn(async () => undefined)
  },
  worker: { on: vi.fn(), close: vi.fn(async () => undefined) },
  processor: undefined as undefined | ((job: { name: string }) => unknown),
  workerOpts: undefined as unknown
}));
vi.mock('bullmq', () => ({
  Queue: vi.fn(function Queue() {
    return bull.queue;
  }),
  Worker: vi.fn(function Worker(_name: string, processor: (job: { name: string }) => unknown, opts: unknown) {
    bull.processor = processor;
    bull.workerOpts = opts;
    return bull.worker;
  })
}));

const ioredis = vi.hoisted(() => ({
  instances: [] as Array<{ url: string; opts: unknown; quit: ReturnType<typeof vi.fn>; on: ReturnType<typeof vi.fn> }>,
  connect: vi.fn(async () => undefined)
}));
vi.mock('ioredis', () => ({
  default: vi.fn(function IORedis(url: string, opts: unknown) {
    const inst = {
      url,
      opts,
      quit: vi.fn(async () => 'OK'),
      duplicate: vi.fn(() => ({ url })),
      on: vi.fn(),
      connect: ioredis.connect,
      ping: vi.fn(async () => 'PONG'),
      disconnect: vi.fn()
    };
    ioredis.instances.push(inst);
    return inst;
  })
}));

const tasks = vi.hoisted(() => ({
  tickReminders: vi.fn(async () => 'reminders-done'),
  broadcastTrending: vi.fn(async () => 'trending-done'),
  runWeeklyDigest: vi.fn(async () => 'digest-done')
}));
vi.mock('../modules/events/reminders', () => ({ tickReminders: tasks.tickReminders }));
vi.mock('../modules/trending/trending.routes', () => ({ broadcastTrending: tasks.broadcastTrending }));
vi.mock('../modules/digest/digest.service', () => ({ runWeeklyDigest: tasks.runWeeklyDigest }));

import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';
import { mail } from './mail';
import { captureError, initSentry, isSentryEnabled } from './sentry';
import { connectDB } from './db';
import { REFRESH_COOKIE, refreshCookieOpts } from './cookies';

const original = { ...env };

beforeEach(() => {
  // vi.resetModules() reloads our files but not mongoose, which keeps the compiled model.
  mongoose.deleteModel(/^KeyValue$/);
  vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  vi.spyOn(logger, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  Object.assign(env, original);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sentry.init.mockClear();
  sentry.captureException.mockClear();
});

describe('env', () => {
  it('parses required values and applies defaults', () => {
    expect(env.MONGODB_URI).toBe('mongodb://127.0.0.1:27017/work-test');
    expect(env.JWT_ACCESS_TTL).toBeTypeOf('string');
    expect(env.PORT).toBeTypeOf('number');
    expect(env.MAILTRAP_PORT).toBeTypeOf('number');
  });
});

describe('cookies', () => {
  it('uses a lax, non-secure httpOnly cookie outside production', () => {
    expect(REFRESH_COOKIE).toBe('work_rt');
    expect(refreshCookieOpts).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
  });

  it('switches to SameSite=None + Secure in production for the cross-site web app', async () => {
    vi.resetModules();
    process.env.NODE_ENV = 'production';
    try {
      const prod = await import('./cookies');
      expect(prod.refreshCookieOpts).toMatchObject({ secure: true, sameSite: 'none', httpOnly: true });
      const prodLogger = await import('./logger');
      expect(prodLogger.logger.level).toBe('info');
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });
});

describe('mail', () => {
  const msg = { to: 'amel@work.dz', subject: 'Vérifiez votre email', html: '<p>Saha <a href="x">lien</a></p>' };

  it('previews the message in development without sending anything', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await mail.send(msg);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('Saha lien');
  });

  it('delivers through Resend when a key is configured', async () => {
    env.RESEND_API_KEY = 're_test_key';
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    await mail.send(msg);

    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    expect(JSON.parse(init.body as string)).toEqual({ from: env.MAIL_FROM, ...msg });
  });

  it('surfaces Resend errors with the response body', async () => {
    env.RESEND_API_KEY = 're_test_key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('domain not verified', { status: 403 }))
    );
    await expect(mail.send(msg)).rejects.toThrow('Resend responded 403: domain not verified');
    expect(logger.error).toHaveBeenCalled();
  });

  it('still reports the status when the error body cannot be read', async () => {
    env.RESEND_API_KEY = 're_test_key';
    const broken = { ok: false, status: 500, text: () => Promise.reject(new Error('stream closed')) };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => broken)
    );
    await expect(mail.send(msg)).rejects.toThrow('Resend responded 500: ');
  });

  it('logs an error instead of silently dropping mail in production without a key', async () => {
    env.NODE_ENV = 'production';
    await mail.send(msg);
    expect(logger.error).toHaveBeenCalledWith(
      { to: msg.to, subject: msg.subject },
      'mail.send skipped — RESEND_API_KEY not set in production'
    );
  });
});

describe('sentry', () => {
  it('stays disabled and silent without a DSN', () => {
    expect(isSentryEnabled()).toBe(false);
    initSentry();
    captureError(new Error('x'));
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('initialises with full tracing outside production and reports errors', () => {
    env.SENTRY_DSN = 'https://key@o1.ingest.sentry.io/1';
    initSentry();
    expect(sentry.init).toHaveBeenCalledWith({
      dsn: 'https://key@o1.ingest.sentry.io/1',
      environment: 'test',
      tracesSampleRate: 1.0
    });
    const err = new Error('boom');
    captureError(err);
    expect(sentry.captureException).toHaveBeenCalledWith(err);
  });

  it('samples 10% of traces in production', () => {
    env.SENTRY_DSN = 'https://key@o1.ingest.sentry.io/1';
    env.NODE_ENV = 'production';
    initSentry();
    expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({ tracesSampleRate: 0.1 }));
  });
});

describe('db', () => {
  it('connects with strict queries and auto-indexing outside production', async () => {
    const connect = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    const set = vi.spyOn(mongoose, 'set');
    await connectDB();
    expect(set).toHaveBeenCalledWith('strictQuery', true);
    expect(connect).toHaveBeenCalledWith('mongodb://127.0.0.1:27017/work-test', { autoIndex: true });
  });

  it('disables auto-indexing in production', async () => {
    env.NODE_ENV = 'production';
    const connect = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    await connectDB();
    expect(connect).toHaveBeenCalledWith(expect.any(String), { autoIndex: false });
  });
});

describe('redis', () => {
  it('never opens a network connection under test', async () => {
    vi.resetModules();
    ioredis.instances.length = 0;
    const mod = await import('./redis');
    expect(mod.redis).toBeTruthy();
    expect(ioredis.instances.some((i) => i.url === 'redis://cache.work.dz:6379')).toBe(false);
  });

  it('uses REDIS_URL when it answers, and steps back when the connection drops', async () => {
    vi.resetModules();
    ioredis.instances.length = 0;
    const { connectRedis, redisClient, disconnectRedis } = await import('./redis');
    expect(await connectRedis()).toBe(true);
    const inst = ioredis.instances[0];
    expect(inst.url).toBe('redis://cache.work.dz:6379');
    expect(redisClient()).toBe(inst);
    const events = inst.on.mock.calls.map((c) => c[0]);
    expect(events).toEqual(['error', 'close', 'ready']);
    await disconnectRedis();
    expect(inst.quit).toHaveBeenCalled();
    expect(redisClient()).toBeNull();
  });

  it('starts without Redis when the host is gone or not configured', async () => {
    vi.resetModules();
    ioredis.connect.mockRejectedValueOnce(new Error('getaddrinfo ENOTFOUND'));
    const { connectRedis, redisClient } = await import('./redis');
    expect(await connectRedis()).toBe(false);
    expect(redisClient()).toBeNull();

    const { env: freshEnv } = await import('./env');
    freshEnv.REDIS_URL = undefined;
    expect(await connectRedis()).toBe(false);
  });
});

describe('background jobs', () => {
  async function loadJobs(digest: boolean, withRedis = true) {
    vi.resetModules();
    process.env.RUN_DIGEST_LOOP = digest ? 'true' : '';
    const { connectRedis } = await import('./redis');
    if (withRedis) await connectRedis();
    ioredis.instances.length = 0;
    Object.values(bull.queue).forEach((f) => f.mockClear());
    bull.worker.on.mockClear();
    const jobs = await import('./jobs');
    process.env.RUN_DIGEST_LOOP = '';
    return jobs;
  }

  it('schedules reminders and trending, disables the digest outside production and routes jobs', async () => {
    const { startJobs } = await loadJobs(false);
    await startJobs();

    expect(ioredis.instances).toHaveLength(2);
    expect(ioredis.instances[0]).not.toBe(ioredis.instances[1]);
    const schedulers = bull.queue.upsertJobScheduler.mock.calls.map((c) => (c as unknown[])[0]);
    expect(schedulers).toEqual(['reminders', 'trending']);
    expect(bull.queue.removeJobScheduler).toHaveBeenCalledWith('digest');
    expect(bull.queue.add.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['reminders', 'trending']);
    expect(bull.workerOpts).toMatchObject({ concurrency: 2 });

    expect(await bull.processor!({ name: 'reminders' })).toBe('reminders-done');
    expect(await bull.processor!({ name: 'trending' })).toBe('trending-done');
    expect(await bull.processor!({ name: 'digest' })).toBe('digest-done');
    expect(await bull.processor!({ name: 'unknown' })).toBeUndefined();
  });

  it('enables the weekly digest on demand and logs failed jobs', async () => {
    const { startJobs } = await loadJobs(true);
    await startJobs();
    expect(bull.queue.upsertJobScheduler).toHaveBeenCalledWith(
      'digest',
      { pattern: '0 12 * * 0', tz: 'UTC' },
      expect.objectContaining({ name: 'digest' })
    );
    expect(bull.queue.removeJobScheduler).not.toHaveBeenCalled();

    const [event, onFailed] = bull.worker.on.mock.calls[0] as unknown as [string, (job: unknown, err: Error) => void];
    expect(event).toBe('failed');
    const err = new Error('smtp down');
    const { logger: freshLogger } = await import('./logger');
    const spy = vi.spyOn(freshLogger, 'error').mockImplementation(() => undefined);
    onFailed({ name: 'digest' }, err);
    onFailed(undefined, err);
    expect(spy).toHaveBeenCalledWith(err, 'job digest failed');
    expect(spy).toHaveBeenCalledWith(err, 'job ? failed');
  });

  it('closes the worker, queue and both connections on stop', async () => {
    const { startJobs, stopJobs } = await loadJobs(false);
    await startJobs();
    await stopJobs();
    expect(bull.worker.close).toHaveBeenCalledWith(true);
    expect(bull.queue.close).toHaveBeenCalled();
    expect(ioredis.instances.every((i) => i.quit.mock.calls.length === 1)).toBe(true);
  });

  it('falls back to in-process timers without Redis', async () => {
    vi.useFakeTimers();
    try {
      const { startJobs, stopJobs } = await loadJobs(false, false);
      tasks.tickReminders.mockClear();
      await startJobs();
      expect(bull.queue.add).not.toHaveBeenCalled();
      expect(tasks.tickReminders).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(tasks.tickReminders).toHaveBeenCalledTimes(2);
      await stopJobs();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(tasks.tickReminders).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops cleanly even if jobs never started', async () => {
    const { stopJobs } = await loadJobs(false);
    await expect(stopJobs()).resolves.toBeUndefined();
  });
});
