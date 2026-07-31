import type * as SentryType from '@sentry/nextjs';

/**
 * Server/edge error tracking, lazy-loaded. The SDK is imported only when
 * NEXT_PUBLIC_SENTRY_DSN is set, keeping it out of the middleware/edge bundle
 * when Sentry is off. No `withSentryConfig` wrapper, so the build is untouched.
 */
export async function register(): Promise<void> {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    const Sentry = await import('@sentry/nextjs');
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0
    });
  }
}

// Captures errors thrown while rendering React Server Components.
export async function onRequestError(...args: Parameters<typeof SentryType.captureRequestError>): Promise<void> {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
}
