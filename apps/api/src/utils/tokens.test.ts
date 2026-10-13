import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';

let tokens: typeof import('./tokens').tokens;
let redis: typeof import('../config/redis').redis;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/unused';
  ({ tokens } = await import('./tokens'));
  ({ redis } = await import('../config/redis'));
});

describe('tokens', () => {
  it('issues a url-safe single-use token bound to the user', async () => {
    const t = await tokens.issue('verify', 'amine-id');
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await tokens.consume('verify', t)).toBe('amine-id');
    expect(await tokens.consume('verify', t)).toBeNull();
  });

  it('scopes tokens by purpose', async () => {
    const t = await tokens.issue('reset', 'sara-id');
    expect(await tokens.consume('verify', t)).toBeNull();
    expect(await tokens.consume('reset', t)).toBe('sara-id');
  });

  it('sets a purpose-specific expiry', async () => {
    const v = await tokens.issue('verify', 'u1');
    const r = await tokens.issue('reset', 'u1');
    expect(await redis.ttl(`tok:verify:${v}`)).toBe(60 * 60 * 24);
    expect(await redis.ttl(`tok:reset:${r}`)).toBe(60 * 30);
  });

  it('returns null for an unknown token', async () => {
    expect(await tokens.consume('reset', 'does-not-exist')).toBeNull();
  });
});

describe('asyncHandler', () => {
  it('forwards rejected promises to next', async () => {
    const { asyncHandler } = await import('./asyncHandler');
    const boom = new Error('boom');
    const next = vi.fn() as unknown as NextFunction;
    asyncHandler(async () => {
      throw boom;
    })({} as Request, {} as Response, next);
    await vi.waitFor(() => expect(next).toHaveBeenCalledWith(boom));
  });

  it('does not call next on success', async () => {
    const { asyncHandler } = await import('./asyncHandler');
    const next = vi.fn() as unknown as NextFunction;
    const fn = vi.fn(async () => 'ok');
    asyncHandler(fn)({ params: { id: '1' } } as unknown as Request, {} as Response, next);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
  });
});
