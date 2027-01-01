import { isAxiosError } from 'axios';

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

/** What went wrong, for the cases a screen explains in its own words. */
export const apiErrorCode = (e: unknown): string | undefined =>
  isAxiosError<ApiErrorBody>(e) ? e.response?.data?.error?.code : undefined;

/** Server-provided error message from an API failure, or the fallback when absent. */
export function apiErrorMessage(e: unknown, fallback: string): string {
  if (!isAxiosError<ApiErrorBody>(e)) return fallback;
  return e.response?.data?.error?.message ?? fallback;
}
