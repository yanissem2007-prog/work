import { env } from './env';

export const REFRESH_COOKIE = 'work_rt';

/**
 * Refresh-token cookie options.
 *
 * Browsers reach the API through the website's own domain (/api/v1 is proxied,
 * see apps/web/next.config.mjs), so this is a first-party cookie. Safari and
 * other browsers that block third-party cookies keep people signed in, and
 * `SameSite=Lax` stops other sites from sending it.
 */
const isProd = env.NODE_ENV === 'production';

export const refreshCookieOpts = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax' as const,
  // Path '/' so the cookie is sent to every API route, not just /api/v1/auth.
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000
};

/** To delete the cookie. Same options without maxAge: Express would renew it otherwise. */
export const clearRefreshCookieOpts = { ...refreshCookieOpts, maxAge: undefined };
