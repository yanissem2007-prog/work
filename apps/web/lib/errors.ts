import { isAxiosError } from 'axios';

interface ApiErrorBody {
  error?: { message?: string };
}

/** Server-provided error message from an API failure, or the fallback when absent. */
export function apiErrorMessage(e: unknown, fallback: string): string {
  if (!isAxiosError<ApiErrorBody>(e)) return fallback;
  return e.response?.data?.error?.message ?? fallback;
}
