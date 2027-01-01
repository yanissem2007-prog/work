import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { api } from './api';
import { setServerErrorTexts } from './errors';
import { uploadFile, uploadImage } from './upload';

const file = new File(['cv'], 'cv.pdf', { type: 'application/pdf' });
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('uploadFile', () => {
  beforeEach(() => {
    vi.spyOn(api, 'post').mockResolvedValue({
      data: {
        data: { apiKey: 'k', timestamp: 1, signature: 's', folder: 'cv', uploadUrl: 'https://storage.test/upload' }
      }
    });
  });

  it('sends the file with the signature and returns its address', async () => {
    fetchMock.mockResolvedValue(reply(200, { secure_url: 'https://storage.test/cv.pdf' }));
    expect(await uploadFile(file, 'cv')).toBe('https://storage.test/cv.pdf');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://storage.test/upload');
    expect((init.body as FormData).get('signature')).toBe('s');
  });

  it('throws when storage refuses the file', async () => {
    fetchMock.mockResolvedValue(reply(400, { error: 'too big' }));
    await expect(uploadFile(file, 'cv')).rejects.toThrow('400');
  });
});

describe('uploadImage', () => {
  it('sends the session token to the site route', async () => {
    useAuthStore.setState({ accessToken: 'token' });
    fetchMock.mockResolvedValue(reply(200, { url: 'https://storage.test/me.webp' }));
    expect(await uploadImage(file)).toBe('https://storage.test/me.webp');
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer token' });
  });

  it('gives the reason of a refusal in the language of the reader', async () => {
    setServerErrorTexts({ FILE_TYPE: 'Utilise une image.' });
    fetchMock.mockResolvedValue(reply(415, { error: 'Unsupported file type' }));
    await expect(uploadImage(file)).rejects.toThrow('Utilise une image.');
  });
});
