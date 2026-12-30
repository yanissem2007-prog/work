import crypto from 'crypto';
import type { Request } from 'express';
import type {
  StateStoreStoreCallback as StoreCallback,
  StateStoreVerifyCallback as VerifyCallback
} from 'passport-oauth2';
import { env } from '../../config/env';

const STATE_COOKIE = 'work_oauth_state';
const cookieOpts = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  // Lax: the cookie comes back when the provider redirects the browser here.
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 10 * 60_000
};

const same = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/**
 * Ties a sign-in to the browser that started it. Without this, a link with
 * someone else's authorisation code would sign the visitor in to that person's
 * account. The API keeps no server session, so the value lives in a cookie.
 */
export class CookieStateStore {
  store(req: Request, callback: StoreCallback): void;
  store(req: Request, _meta: unknown, callback: StoreCallback): void;
  store(req: Request, metaOrCallback: unknown, maybeCallback?: StoreCallback) {
    const callback = maybeCallback ?? (metaOrCallback as StoreCallback);
    const state = crypto.randomBytes(24).toString('base64url');
    req.res!.cookie(STATE_COOKIE, state, cookieOpts);
    callback(null, state);
  }

  verify(req: Request, state: string, callback: VerifyCallback): void;
  verify(req: Request, state: string, _meta: unknown, callback: VerifyCallback): void;
  verify(req: Request, state: string, metaOrCallback: unknown, maybeCallback?: VerifyCallback) {
    const callback = maybeCallback ?? (metaOrCallback as VerifyCallback);
    const expected = req.cookies?.[STATE_COOKIE];
    req.res!.clearCookie(STATE_COOKIE, { ...cookieOpts, maxAge: undefined });
    const ok = typeof expected === 'string' && typeof state === 'string' && same(expected, state);
    if (ok) callback(null, true, state);
    else callback(null, false, { message: 'Sign-in was not started in this browser' });
  }
}
