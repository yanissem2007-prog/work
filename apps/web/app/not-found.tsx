import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Plate } from '@/components/brand/Plate';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <main className="grid min-h-dvh place-items-center bg-plate px-6 text-plate-ink">
      <div className="max-w-xl">
        <Plate size="xl" tone="white">
          404
        </Plate>
        <h1 className="mt-8 font-display text-5xl leading-[0.95]">{t('notFound.title')}</h1>
        <Link
          href="/"
          className="mt-8 inline-flex rounded-md bg-plate-ink px-6 py-3.5 text-lg font-semibold text-white transition-opacity hover:opacity-85"
        >
          {t('notFound.cta')}
        </Link>
      </div>
    </main>
  );
}
