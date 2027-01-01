'use client';
import { useMessages } from 'next-intl';
import { setServerErrorTexts } from '@/lib/errors';

interface Texts {
  errors: { server: Record<string, string> };
}

/** Toasts are raised outside React: this hands them the texts of the current language. */
export function ServerErrorTexts() {
  const { errors } = useMessages() as unknown as Texts;
  if (typeof window !== 'undefined') setServerErrorTexts(errors.server);
  return null;
}
