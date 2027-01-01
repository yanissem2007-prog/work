import { isAxiosError } from 'axios';

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

/** What went wrong, for the cases a screen explains in its own words. */
export const apiErrorCode = (e: unknown): string | undefined =>
  isAxiosError<ApiErrorBody>(e) ? e.response?.data?.error?.code : undefined;

/** Why an AI tool gave nothing, as a key of the `studio` texts. */
export function aiErrorKey(e: unknown): 'unavailable' | 'dailyLimit' | 'tooMany' | 'failed' {
  const status = isAxiosError(e) ? e.response?.status : undefined;
  if (status === 503) return 'unavailable';
  if (status === 429) return apiErrorCode(e) === 'AI_DAILY_LIMIT' ? 'dailyLimit' : 'tooMany';
  return 'failed';
}

/** Server-provided error message from an API failure, or the fallback when absent. */
export function apiErrorMessage(e: unknown, fallback: string): string {
  if (!isAxiosError<ApiErrorBody>(e)) return fallback;
  return e.response?.data?.error?.message ?? fallback;
}
