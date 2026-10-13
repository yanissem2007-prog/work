import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from './errors';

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
});
