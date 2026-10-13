import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <main className="relative grid min-h-dvh place-items-center px-6 overflow-hidden">
      <div className="text-center">
        <p className="text-eyebrow mb-3">404</p>
        <h1 className="font-display text-6xl md:text-8xl tracking-tightest leading-none">
          {t.rich('notFound.title', {
            em: (chunks) => <span className="text-accent italic">{chunks}</span>
          })}
        </h1>
        <p className="mt-4 text-muted">{t('notFound.body')}</p>
        <Link href="/" className="inline-block mt-8">
          <Button variant="accent" size="lg">
            {t('notFound.cta')} <ArrowRight size={16} />
          </Button>
        </Link>
      </div>
    </main>
  );
}
