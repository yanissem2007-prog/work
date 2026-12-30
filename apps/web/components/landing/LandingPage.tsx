'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { Job } from '@work/types';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { Logo } from '@/components/brand/Plate';
import { BigPlate, currentSeries } from '@/components/plate/BigPlate';
import { useAuthStore } from '@/stores/authStore';
import type { MarketOverview } from '@/lib/market';
import { wilayaName } from '@/lib/wilayas';
import { Hero } from './Hero';
import { ScoreDemo } from './ScoreDemo';
import { DEFAULT_WILAYA, TOOLS } from './landing.data';

const WRAP = 'mx-auto max-w-[1720px] px-4 sm:px-8';
const SECTION_TITLE = 'font-display text-[length:clamp(3rem,7.5vw,8.5rem)] leading-[0.88] rtl:leading-[1.12]';

export function LandingPage({ overview, jobs }: { overview: MarketOverview | null; jobs: Job[] | null }) {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  const [wilaya, setWilaya] = useState(DEFAULT_WILAYA);
  useEffect(() => {
    if (token) router.replace('/home');
  }, [token, router]);

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <Nav />
      <main>
        <Hero overview={overview} jobs={jobs} wilaya={wilaya} onWilaya={setWilaya} />
        <ScoreDemo />
        <Tools />
        <YourPlate wilaya={wilaya} />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  const t = useTranslations('landing.nav');
  return (
    <header className="bg-plate text-plate-ink">
      <nav className={`${WRAP} flex h-20 items-center gap-7`}>
        <Link href="/" aria-label="WORK">
          <Logo tone="ink" />
        </Link>
        <div className="hidden items-center gap-7 text-lg font-medium md:flex">
          <Link href="/jobs" className="decoration-2 underline-offset-4 hover:underline">
            {t('jobs')}
          </Link>
          {(['score', 'tools', 'plate'] as const).map((id) => (
            <a key={id} href={`#${id}`} className="decoration-2 underline-offset-4 hover:underline">
              {t(id)}
            </a>
          ))}
        </div>
        <Link
          href="/login"
          className="ms-auto rounded-md px-3 py-2 text-lg font-semibold decoration-2 underline-offset-4 hover:underline"
        >
          {t('signIn')}
        </Link>
        <Link
          href="/register"
          className="hidden rounded-md bg-plate-ink px-5 py-2.5 text-lg font-semibold text-white transition-opacity hover:opacity-85 sm:block"
        >
          {t('join')}
        </Link>
      </nav>
    </header>
  );
}

function Tools() {
  const t = useTranslations('landing.tools');
  return (
    <section id="tools" className="bg-bg-elev">
      <div className={`${WRAP} py-20 sm:py-28`}>
        <h2 className={`${SECTION_TITLE} max-w-[14ch]`}>{t('title')}</h2>
        <dl className="mt-12 border-t-[3px] border-fg">
          {TOOLS.map((x) => (
            <div key={x.id} className="border-b border-border-strong">
              <Link
                href={x.href}
                className="grid gap-x-12 gap-y-3 py-8 transition-colors hover:bg-plate hover:text-plate-ink sm:px-4 lg:grid-cols-[1.2fr_1fr] lg:items-center"
              >
                <dt className="font-display text-[length:clamp(2.2rem,4.2vw,4.6rem)] leading-[0.95]">
                  {t(`items.${x.id}.t`)}
                </dt>
                <dd className="max-w-[52ch] text-lg sm:text-xl">{t(`items.${x.id}.d`)}</dd>
              </Link>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** The closing offer, wearing the wilaya picked on the map. */
function YourPlate({ wilaya }: { wilaya: string }) {
  const t = useTranslations('landing.plate');
  const locale = useLocale();
  return (
    <section id="plate" className="bg-plate-ink text-white">
      <div className={`${WRAP} py-20 sm:py-28`}>
        <h2 className={`${SECTION_TITLE} max-w-[16ch]`}>{t('title')}</h2>
        <BigPlate plate={{ series: currentSeries(), wilaya }} className="mt-10 sm:mt-14" />
        <div className="mt-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-[58ch] text-xl text-white/85">
            {t('body', { wilaya: `${wilaya} ${wilayaName(wilaya, locale)}` })}
          </p>
          <Link
            href={`/register?wilaya=${wilaya}`}
            className="shrink-0 self-start rounded-md bg-plate px-8 py-5 text-2xl font-semibold text-plate-ink transition-opacity hover:opacity-90"
          >
            {t('cta')}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const t = useTranslations('landing.footer');
  return (
    <footer className="bg-plate-ink text-white/75">
      <div className={`${WRAP} flex flex-wrap items-center gap-x-8 gap-y-5 border-t border-white/20 py-8`}>
        <p className="me-auto max-w-[60ch] text-sm">{t('tagline')}</p>
        <div className="flex items-center gap-3 text-fg">
          <LanguageSwitcher variant="inline" />
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
