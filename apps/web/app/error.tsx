'use client';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { RotateCcw, Home } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors');
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Surface to monitoring later
      console.error(error);
    }
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="text-center max-w-md">
        <p className="text-eyebrow mb-3">{t('page.eyebrow')}</p>
        <h1 className="font-display text-4xl tracking-tighter">{t('page.title')}</h1>
        <p className="mt-2 text-muted text-sm">{t('page.body')}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="accent" onClick={reset}>
            <RotateCcw size={14} /> {t('page.retry')}
          </Button>
          <Button asChild variant="panel">
            <Link href="/">
              <Home size={14} /> {t('page.home')}
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
