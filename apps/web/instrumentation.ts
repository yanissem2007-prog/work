import * as Sentry from '@sentry/nextjs';

/**
 * Server/edge error tracking, initialised only when NEXT_PUBLIC_SENTRY_DSN is
 * set — local dev and CI stay silent. Deliberately no `withSentryConfig`
 * wrapper in next.config: runtime capture works without it (we just skip
 * source-map upload), which keeps the production build untouched.
 */
export function register(): void {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0
    });
  }
}

// Captures errors thrown while rendering React Server Components.
export const onRequestError = Sentry.captureRequestError;
