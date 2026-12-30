import { describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/unused';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
});

import { accountKey, clientIp, clientKey } from './rateLimit';

const req = (headers: Record<string, string>, body?: unknown) =>
  ({ headers, body, ip: '10.0.0.1' }) as unknown as Request;

describe('rate limit keys', () => {
  it('uses the visitor address, not the web host in between', () => {
    expect(clientIp(req({ 'x-forwarded-for': '105.98.1.2, 76.76.21.9' }))).toBe('105.98.1.2');
    expect(clientIp(req({}))).toBe('10.0.0.1');
  });

  it('counts an IPv6 network as one visitor', () => {
    const a = clientIp(req({ 'x-forwarded-for': '2a01:cb00:1:2:aaaa::1' }));
    expect(a).toBe(clientIp(req({ 'x-forwarded-for': '2a01:cb00:1:2:bbbb::9' })));
  });

  it('gives signed-in people their own allowance, but not forged tokens', () => {
    const token = jwt.sign({ sub: 'u1' }, 'test-access-secret-0123456789');
    expect(clientKey(req({ authorization: `Bearer ${token}` }))).toBe('user:u1');
    expect(clientKey(req({ authorization: 'Bearer nope' }))).toBe('ip:10.0.0.1');
  });

  it('limits sign-in per account, whatever the address or spelling', () => {
    const key = (ip: string, email: string) => accountKey(req({ 'x-forwarded-for': ip }, { email }));
    expect(key('1.1.1.1', 'Sara@work.dz ')).toBe(key('2.2.2.2', 'sara@work.dz'));
    expect(accountKey(req({}, {}))).toBe('ip:10.0.0.1');
  });
});
