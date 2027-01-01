import { useAuthStore } from '@/stores/authStore';
import { api } from './api';
import { serverErrorText } from './errors';

const REFUSALS: Record<number, string> = { 413: 'FILE_TOO_LARGE', 415: 'FILE_TYPE', 503: 'STORAGE_OFF' };

/**
 * Sends a file straight to storage with a short-lived signature from the API,
 * and returns its address. Throws when storage is off or refuses the file.
 */
export async function uploadFile(file: File, folder: string): Promise<string> {
  const { data } = await api.post('/media/sign', { folder });
  const s = data.data as Record<'apiKey' | 'timestamp' | 'signature' | 'folder' | 'uploadUrl', string>;
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', s.apiKey);
  form.append('timestamp', String(s.timestamp));
  form.append('signature', s.signature);
  form.append('folder', s.folder);
  const res = await fetch(s.uploadUrl, { method: 'POST', body: form });
  const body = (await res.json().catch(() => null)) as { secure_url?: string } | null;
  if (!res.ok || !body?.secure_url) throw new Error(`Storage refused the file (${res.status})`);
  return body.secure_url;
}

/** Profile and CV pictures. They go through the site's own route, which checks type and size. */
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${useAuthStore.getState().accessToken ?? ''}` },
    body
  });
  const reply = (await res.json().catch(() => ({}))) as { url?: string };
  if (!res.ok || !reply.url) throw new Error(serverErrorText(REFUSALS[res.status] ?? ''));
  return reply.url;
}
