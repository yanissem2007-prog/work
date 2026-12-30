import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';

const PAGES = ['about', 'help', 'privacy', 'terms', 'security'] as const;
type Page = (typeof PAGES)[number];
type Props = { params: Promise<{ page: string }> };

/** Next resolves real routes first, so only unknown addresses end here. */
async function read({ params }: Props): Promise<Page> {
  const { page } = await params;
  if (!PAGES.includes(page as Page)) notFound();
  return page as Page;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const t = await getTranslations(`pages.${await read(props)}`);
  return { title: t('title'), description: t('intro') };
}

export default async function InfoPage(props: Props) {
  const page = await read(props);
  const t = await getTranslations('pages');
  const sections = t.raw(`${page}.sections`) as { t: string; d: string }[];
  const isLegal = page === 'privacy' || page === 'terms' || page === 'security';

  return (
    <div className="min-h-dvh bg-bg">
      <SiteHeader />
      <main className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
        <h1 className="max-w-[18ch] text-4xl font-semibold leading-tight tracking-tighter">{t(`${page}.title`)}</h1>
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-muted">{t(`${page}.intro`)}</p>
        <div className="mt-14 border-t border-border">
          {sections.map((s) => (
            <section key={s.t} className="grid gap-3 border-b border-border py-8 md:grid-cols-[1fr_2fr] md:gap-12">
              <h2 className="text-lg font-semibold">{s.t}</h2>
              <p className="max-w-[64ch] leading-relaxed text-fg-soft">{s.d}</p>
            </section>
          ))}
        </div>
        {isLegal && <p className="mt-6 text-sm text-muted">{t('updated')}</p>}
      </main>
      <SiteFooter />
    </div>
  );
}
