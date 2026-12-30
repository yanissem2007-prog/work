'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { useAuthStore } from '@/stores/authStore';
import { FeatureSections } from './FeatureSections';
import { Hero } from './Hero';
import { LiveJobs } from './LiveJobs';
import { AUDIENCES } from './landing.data';
import { FLIP, SECTION } from './styles';

export function LandingPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  useEffect(() => {
    if (token) router.replace('/home');
  }, [token, router]);

  return (
    <div className="min-h-dvh bg-bg">
      <SiteHeader />
      <main>
        <Hero />
        <Audience />
        <LiveJobs />
        <FeatureSections />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

function Audience() {
  const t = useTranslations('landing.audience');
  return (
    <section className="border-b border-border bg-bg-elev">
      <div className={`${SECTION} flex flex-col gap-x-12 gap-y-3 py-7 md:flex-row md:items-center`}>
        <h2 className="shrink-0 text-sm text-muted">{t('label')}</h2>
        <ul className="flex flex-wrap gap-x-8 gap-y-2 font-medium">
          {AUDIENCES.map((id) => (
            <li key={id}>{t(`items.${id}`)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Closing() {
  const t = useTranslations('landing.closing');
  return (
    <section className="midnight">
      <div className={`${SECTION} flex flex-col gap-8 py-20 sm:py-24 lg:flex-row lg:items-end lg:justify-between`}>
        <div>
          <h2 className="max-w-[17ch] text-4xl font-semibold leading-tight tracking-tighter">{t('title')}</h2>
          <p className="mt-4 text-lg text-[#99a2c4]">{t('subtitle')}</p>
        </div>
        <Link
          href="/register"
          className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-8 font-medium text-midnight transition-colors hover:bg-[#dfe2f5]"
        >
          {t('cta')} <ArrowRight size={18} className={FLIP} />
        </Link>
      </div>
    </section>
  );
}
