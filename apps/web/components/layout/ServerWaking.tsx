'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useServerStore } from '@/stores/serverStore';

/** Wakes the API as soon as anyone opens the site, and explains the wait if a request is stuck on it. */
export function ServerWaking() {
  const t = useTranslations('shell');
  const waking = useServerStore((s) => s.waking);

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL;
    if (base) fetch(new URL('/health', base)).catch(() => undefined);
  }, []);

  if (!waking) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-0 z-[90] bg-plate px-4 py-2 text-center text-sm font-medium text-plate-ink"
    >
      {t('waking')}
    </p>
  );
}
