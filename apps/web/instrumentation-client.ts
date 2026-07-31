import type * as SentryType from '@sentry/nextjs';

/**
 * Browser error tracking, lazy-loaded. The SDK is pulled in via dynamic import
 * only when NEXT_PUBLIC_SENTRY_DSN is set, so it lands in a separate async chunk
 * instead of the main bundle — the landing stays within its JS budget when
 * Sentry is off (local/CI, or prod without a DSN).
 */
let sentry: typeof SentryType | null = null;
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void import('@sentry/nextjs').then((S) => {
    sentry = S;
    S.init({ dsn, environment: process.env.NODE_ENV, tracesSampleRate: 0.1 });
  });
}

// Forwards to Sentry once loaded; a no-op before it is (or when disabled).
export function onRouterTransitionStart(...args: Parameters<typeof SentryType.captureRouterTransitionStart>): void {
  sentry?.captureRouterTransitionStart(...args);
}
