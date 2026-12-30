import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit, type Options } from 'express-rate-limit';
import { env } from '../config/env';

/**
 * The visitor's address. Browsers reach the API through the website (see
 * next.config.mjs), so the socket address is the web host's, shared by
 * everybody; the visitor is the first hop of X-Forwarded-For. A direct caller
 * can forge that header, which is why sign-in is limited per account below.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0].trim();
  const ip = first || req.ip || 'unknown';
  // An IPv6 subscriber owns a whole /64: count the network, not the address.
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}

/** Signed-in people get their own allowance, so a whole campus behind one address is not throttled together. */
export function clientKey(req: Request): string {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const { sub } = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as { sub: string };
      return `user:${sub}`;
    } catch {
      // An invalid token earns no allowance of its own.
    }
  }
  return `ip:${clientIp(req)}`;
}

/** The account being signed in to, whatever address the attempt comes from. */
export const accountKey = (req: Request): string => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? `account:${email.trim().toLowerCase()}` : clientKey(req);
};

/** Test runs replay hundreds of requests in seconds from one address. */
const skip = () => env.NODE_ENV === 'test';

export const limitPerMinute = (max: number, keyGenerator: Options['keyGenerator'] = clientKey) =>
  rateLimit({
    windowMs: 60_000,
    max,
    skip,
    keyGenerator,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { trustProxy: false, xForwardedForHeader: false },
    message: {
      success: false,
      data: null,
      error: { code: 'RATE_LIMITED', message: 'Too many requests, try again in a minute' }
    }
  });
