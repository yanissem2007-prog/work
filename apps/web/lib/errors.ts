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

/** Refusals that share a code but deserve their own sentence, by the API's message. */
const BY_MESSAGE: Record<string, string> = {
  'Invalid credentials': 'badCredentials',
  'Current password is incorrect': 'wrongPassword',
  'Email or handle taken': 'accountTaken',
  'Slug taken': 'addressTaken',
  'Already applied': 'alreadyApplied',
  'Already reviewed': 'alreadyReviewed',
  'This application was rejected': 'applicationClosed',
  'The candidate withdrew': 'candidateWithdrew',
  'The minimum salary is above the maximum': 'salaryRange',
  'The deadline is in the past': 'deadlinePast',
  'Choose at least one filter': 'oneFilter',
  'Transfer ownership before leaving': 'transferFirst'
};

let serverTexts: Record<string, string> | undefined;

/** Gives the errors of the API their words in the reader's language (`errors.server`). */
export function setServerErrorTexts(texts: Record<string, string>) {
  serverTexts = texts;
}

/** A known error in the reader's language, or nothing when it is not one. */
export const serverErrorText = (key: string): string => serverTexts?.[key] ?? '';

/** Why the API refused, in the reader's language when it is a known case, or the fallback. */
export function apiErrorMessage(e: unknown, fallback: string): string {
  const error = isAxiosError<ApiErrorBody>(e) ? e.response?.data?.error : undefined;
  if (!error?.message) return fallback;
  if (!serverTexts) return error.message;
  return serverTexts[BY_MESSAGE[error.message]] ?? serverTexts[error.code ?? ''] ?? fallback;
}
