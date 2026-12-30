'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { Logo } from '@/components/brand/Plate';
import { useAuthStore } from '@/stores/authStore';
import { WilayaBoard } from './WilayaBoard';
import { ScoreDemo } from './ScoreDemo';
import { TOOLS } from './landing.data';

const WRAP = 'mx-auto max-w-[1240px] px-5 sm:px-8';

export function LandingPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  useEffect(() => {
    if (token) router.replace('/home');
  }, [token, router]);

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <Nav />
      <main>
        <WilayaBoard />
        <ScoreDemo />
        <Tools />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  const t = useTranslations('landing.nav');
  return (
    <header className="bg-plate text-plate-ink">
      <nav className={`${WRAP} flex h-20 items-center gap-6`}>
        <Link href="/" aria-label="WORK">
          <Logo tone="ink" />
        </Link>
        <div className="hidden items-center gap-6 font-medium md:flex">
          {(['jobs', 'score', 'tools'] as const).map((id) => (
            <a key={id} href={`#${id}`} className="decoration-2 underline-offset-4 hover:underline">
              {t(id)}
            </a>
          ))}
        </div>
        <Link
          href="/login"
          className="ms-auto rounded-md border-2 border-plate-ink px-4 py-2 font-semibold transition-colors hover:bg-plate-ink hover:text-plate"
        >
          {t('signIn')}
        </Link>
      </nav>
    </header>
  );
}

function Tools() {
  const t = useTranslations('landing.tools');
  return (
    <section id="tools" className="bg-bg-elev">
      <div className={`${WRAP} py-16 sm:py-24`}>
        <h2 className="max-w-[18ch] font-display text-[length:clamp(2.4rem,1.6rem+3vw,4.25rem)] leading-[0.95]">
          {t('title')}
        </h2>
        <dl className="mt-10 border-t-2 border-fg">
          {TOOLS.map((x) => (
            <div key={x.id} className="grid gap-x-10 gap-y-2 border-b border-border py-7 md:grid-cols-[1fr_1.4fr]">
              <dt className="font-display text-3xl">
                <Link href={x.href} className="decoration-2 underline-offset-4 hover:underline">
                  {t(`items.${x.id}.t`)}
                </Link>
              </dt>
              <dd className="max-w-[60ch] text-lg text-fg-soft">{t(`items.${x.id}.d`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Closing() {
  const t = useTranslations('landing.closing');
  return (
    <section className="bg-plate-ink text-white">
      <div className={`${WRAP} flex flex-col gap-10 py-20 sm:py-28 lg:flex-row lg:items-end lg:justify-between`}>
        <h2 className="max-w-[13ch] font-display text-[length:clamp(3rem,2rem+5vw,6.5rem)] leading-[0.9]">
          {t('title')}
        </h2>
        <Link
          href="/register"
          className="shrink-0 self-start rounded-md bg-plate px-7 py-4 text-xl font-semibold text-plate-ink transition-opacity hover:opacity-90 lg:self-auto"
        >
          {t('cta')}
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  const t = useTranslations('landing.footer');
  return (
    <footer className="bg-plate-ink text-white/75">
      <div className={`${WRAP} flex flex-wrap items-center gap-x-8 gap-y-5 border-t border-white/20 py-8`}>
        <p className="me-auto max-w-[44ch] text-sm">{t('tagline')}</p>
        <div className="flex items-center gap-3 text-fg">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
