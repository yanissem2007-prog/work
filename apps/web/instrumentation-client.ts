import * as Sentry from '@sentry/nextjs';

// Browser error tracking. No-ops without a DSN, so nothing runs in dev/CI.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0.1
  });
}

// Lets Sentry tie navigations to traces (App Router).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
