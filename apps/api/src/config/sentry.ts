import * as Sentry from '@sentry/node';
import { env } from './env';
import { logger } from './logger';

/**
 * Error tracking. Enabled only when SENTRY_DSN is set, so local dev and CI stay
 * completely untouched (no network calls, no noise). Mirrors the AI-key pattern:
 * the feature configures itself from the environment and no-ops when absent.
 */
export const isSentryEnabled = (): boolean => Boolean(env.SENTRY_DSN);

export function initSentry(): void {
  if (!isSentryEnabled()) {
    logger.info('SENTRY_DSN not set — error tracking disabled');
    return;
  }
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    // 10% of requests traced in prod is plenty for a young app; full in dev.
    tracesSampleRate: env.NODE_ENV === 'production' ? 0.1 : 1.0
  });
  logger.info('Sentry initialised');
}

/** Report an error, but only when Sentry is on. */
export function captureError(err: unknown): void {
  if (isSentryEnabled()) Sentry.captureException(err);
}
