import type { Cv } from '@work/types';

/** Item fields that are bookkeeping, not something a recruiter reads. */
const SKIPPED = new Set(['id', 'current', 'photo']);

function itemText(item: unknown): string {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return '';
  return Object.entries(item)
    .filter(([key, value]) => !SKIPPED.has(key) && typeof value === 'string' && value.trim())
    .map(([, value]) => value as string)
    .join(', ');
}

/** Plain text of a CV made on WORK, visible sections only. */
export function cvToText(cv: Pick<Cv, 'sections'>): string {
  return cv.sections
    .filter((s) => s.visible)
    .map((s) => {
      const body = [s.content, ...(s.items ?? []).map(itemText)].filter(Boolean).join('\n');
      return body && `${s.title ?? s.type}\n${body}`;
    })
    .filter(Boolean)
    .join('\n\n');
}

/** Reads a PDF or text file in the browser: the file itself is never uploaded. */
export async function fileToText(file: File): Promise<string> {
  if (file.type !== 'application/pdf') return file.text();
  const { extractText, getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  return (await extractText(pdf, { mergePages: true })).text;
}
