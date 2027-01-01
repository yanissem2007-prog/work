import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage, setServerErrorTexts } from './errors';

const axiosErrorWith = (data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
    data,
    status: 400,
    statusText: 'Bad Request',
    headers: {},
    config: { headers: new AxiosHeaders() }
  });

describe('apiErrorMessage', () => {
  it('returns the server message from an axios error', () => {
    expect(apiErrorMessage(axiosErrorWith({ error: { message: 'Email taken' } }), 'fallback')).toBe('Email taken');
  });

  it('returns the fallback when the axios response has no message', () => {
    expect(apiErrorMessage(axiosErrorWith({}), 'fallback')).toBe('fallback');
  });

  it('returns the fallback for non-axios errors', () => {
    expect(apiErrorMessage(new Error('boom'), 'fallback')).toBe('fallback');
    expect(apiErrorMessage(undefined, 'fallback')).toBe('fallback');
  });

  it('speaks the language of the reader once the texts are known', () => {
    setServerErrorTexts({ badCredentials: 'Mot de passe incorrect.', MUTED: 'Tu es en sourdine.' });
    const say = (code: string, message: string) =>
      apiErrorMessage(axiosErrorWith({ error: { code, message } }), 'fallback');
    expect(say('INVALID', 'Invalid credentials')).toBe('Mot de passe incorrect.');
    expect(say('MUTED', 'You are muted')).toBe('Tu es en sourdine.');
    expect(say('INTERNAL', 'Internal server error')).toBe('fallback');
  });
});
