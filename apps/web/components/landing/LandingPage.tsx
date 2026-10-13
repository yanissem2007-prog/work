'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ArrowUpRight,
  ArrowRight,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Search,
  Bell,
  CheckCircle2
} from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuthStore } from '@/stores/authStore';
import { AlgeriaMap } from './AlgeriaMap';
import { CAPABILITIES, JOBS, HERO_JOB, COMPANIES, METRICS, ALGERIA_STATS } from './landing.data';

/** Arrows are directional: mirror them when the document runs right-to-left. */
const FLIP = 'rtl:-scale-x-100';

const SECTION = 'mx-auto max-w-[1200px] px-5 sm:px-8';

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
        <Hero />
        <Employers />
        <Capabilities />
        <Terrain />
        <Metrics />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

/* ───────── nav ───────── */
function Nav() {
  const t = useTranslations('landing.nav');
  const links = [
    { label: t('platform'), href: '#platform' },
    { label: t('algeria'), href: '#algeria' },
    { label: t('jobs'), href: '#jobs' }
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg">
      <nav className={`${SECTION} flex h-16 items-center gap-8`}>
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-sm bg-fg text-bg">
            <span className="font-display text-sm font-semibold leading-none">W</span>
          </span>
          <span className="font-display text-xl font-semibold leading-none tracking-tight">WORK</span>
        </Link>
        <div className="ms-2 hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm text-muted transition-colors hover:text-fg">
              {l.label}
            </a>
          ))}
        </div>
        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-surface sm:inline-flex"
          >
            {t('signIn')}
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-md bg-fg px-4 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-90"
          >
            {t('join')} <ArrowUpRight size={14} className={FLIP} />
          </Link>
        </div>
      </nav>
    </header>
  );
}

/* ───────── hero ───────── */
function Hero() {
  const t = useTranslations('landing.hero');

  return (
    <section className="border-b border-border">
      <div className={`${SECTION} grid gap-14 py-20 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-center`}>
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">{t('eyebrow')}</p>
          <h1
            className="mt-6 font-display font-semibold leading-[0.95] tracking-tight"
            style={{ fontSize: 'clamp(2.6rem, 1.4rem + 4.6vw, 5.25rem)' }}
          >
            {t.rich('title', { em: (chunks) => <span className="text-accent">{chunks}</span> })}
          </h1>
          <p className="mt-7 max-w-[48ch] text-base leading-relaxed text-muted sm:text-lg">{t('subtitle')}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-fg px-6 py-3 font-medium text-bg transition-opacity hover:opacity-90"
            >
              {t('ctaPrimary')} <ArrowRight size={16} className={FLIP} />
            </Link>
            <Link
              href="/jobs"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-border-strong px-6 py-3 font-medium transition-colors hover:bg-surface"
            >
              {t('ctaSecondary')}
            </Link>
          </div>
        </div>

        <div className="hidden lg:block">
          <ProductPreview />
        </div>
      </div>
    </section>
  );
}

/** A still frame of the product: one post and one job, as they appear inside WORK. */
function ProductPreview() {
  const t = useTranslations('landing.hero');
  const tj = useTranslations('landing.jobs');
  // `match` already exists in the shared jobs namespace — no need to duplicate it.
  const tjobs = useTranslations('jobs');
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-bg-elev shadow-md">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-muted">
          <Search size={12} /> {t('searchPlaceholder')}
        </div>
        <Bell size={15} className="text-muted" />
      </div>
      <div className="space-y-3 p-4">
        <article className="rounded-md border border-border p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-sm font-semibold">S</span>
            <div>
              <p className="flex items-center gap-1 text-sm font-medium">
                {t('card.name')} <CheckCircle2 size={12} className="text-accent" />
              </p>
              <p className="text-xs text-muted">{t('card.role')}</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed">{t('card.post')}</p>
          <div className="mt-3 flex gap-5 text-muted">
            <span className="flex items-center gap-1 text-xs">
              <Heart size={14} /> 1.2k
            </span>
            <span className="flex items-center gap-1 text-xs">
              <MessageCircle size={14} /> 142
            </span>
            <span className="flex items-center gap-1 text-xs">
              <Repeat2 size={14} /> 86
            </span>
            <Bookmark size={14} className="ms-auto" />
          </div>
        </article>
        <article className="rounded-md border border-border p-4">
          <div className="flex items-start gap-3">
            {/* Same wilaya stamp as the job register below — one language across the page. */}
            <span className="grid h-10 w-12 shrink-0 place-items-center border border-border-strong font-mono text-sm font-semibold tabular-nums">
              {HERO_JOB.wilaya}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{t('card.jobTitle')}</p>
                <span className="font-mono text-xs font-medium text-success">
                  {tjobs('match', { n: HERO_JOB.match })}
                </span>
              </div>
              <p className="text-xs text-muted">
                {HERO_JOB.company} · {t('card.location')}
              </p>
              <p className="mt-0.5 font-mono text-xs">
                {HERO_JOB.salary} {tj('salaryUnit')}
              </p>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

/* ───────── employers ───────── */
function Employers() {
  const t = useTranslations('landing.companies');
  return (
    <section className="border-b border-border bg-surface">
      <div className={`${SECTION} flex flex-col gap-4 py-8 md:flex-row md:items-baseline md:gap-10`}>
        <p className="shrink-0 font-mono text-xs uppercase tracking-[0.16em] text-muted">{t('label')}</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {COMPANIES.map((c) => (
            <li key={c} className="font-display text-base font-medium tracking-tight text-fg-soft">
              {c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────── capabilities ───────── */
function Capabilities() {
  const t = useTranslations('landing.capabilities');
  return (
    <section id="platform" className="border-b border-border">
      <div className={`${SECTION} py-20 sm:py-24`}>
        <SectionLabel text={t('label')} />
        <h2
          className="mt-5 max-w-[22ch] font-display font-semibold leading-tight tracking-tight"
          style={{ fontSize: 'clamp(1.9rem, 1.2rem + 2.4vw, 3rem)' }}
        >
          {t('titleLine1')} <span className="text-muted">{t('titleAccent')}</span> {t('titleLine2')}
        </h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
          {CAPABILITIES.map((c) => (
            <a key={c.id} href={c.href} className="group bg-bg p-7 transition-colors hover:bg-surface">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-xl font-semibold tracking-tight">{t(`items.${c.id}.t`)}</h3>
                <ArrowUpRight
                  size={18}
                  className={`mt-1 shrink-0 text-muted transition-colors group-hover:text-accent ${FLIP}`}
                />
              </div>
              <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-muted">{t(`items.${c.id}.d`)}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── algeria + job register ───────── */
/**
 * The map is not decoration next to a job list, it is the index *of* that
 * list. Every role is stamped with its official wilaya number — the code
 * Algerians read fluently off licence plates and ID cards — and pointing at a
 * role highlights that wilaya on the map.
 */
function Terrain() {
  const t = useTranslations('landing.algeria');
  const tj = useTranslations('landing.jobs');
  const [active, setActive] = useState<string | null>(null);

  return (
    <section id="algeria" className="border-b border-border">
      <div className={`${SECTION} py-20 sm:py-24`}>
        <div className="max-w-[56ch]">
          <SectionLabel text={t('label')} />
          <h2
            className="mt-5 font-display font-semibold leading-tight tracking-tight"
            style={{ fontSize: 'clamp(1.9rem, 1.2rem + 2.4vw, 3rem)' }}
          >
            {t('titlePre')} <span className="text-accent">{t('titleAccent')}</span> {t('titlePost')}
          </h2>
          <p className="mt-5 leading-relaxed text-muted">{t('body')}</p>
        </div>

        <div className="mt-14 grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <div className="relative mx-auto aspect-square w-full max-w-[380px]">
              <AlgeriaMap active={active} />
            </div>
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 border-t border-border pt-6">
              {ALGERIA_STATS.map((s) => (
                <div key={s.id}>
                  <dt className="font-mono text-2xl font-semibold tabular-nums">{s.v}</dt>
                  <dd className="mt-1 text-xs uppercase tracking-[0.14em] text-muted">{t(`stats.${s.id}`)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div id="jobs">
            <div className="flex items-baseline justify-between gap-4 border-b border-border-strong pb-3">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">{tj('label')}</p>
              <Link href="/jobs" className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
                {tj('all')} <ArrowRight size={14} className={FLIP} />
              </Link>
            </div>

            {JOBS.map((j) => (
              <Link
                key={j.id}
                href="/jobs"
                onMouseEnter={() => setActive(j.wilaya)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(j.wilaya)}
                onBlur={() => setActive(null)}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 border-b border-border py-4 transition-colors hover:bg-surface"
              >
                <span
                  aria-label={j.wilaya ? `${tj('wilayaLabel')} ${j.wilaya}` : tj('remote')}
                  className="grid h-9 w-11 shrink-0 place-items-center border border-border-strong font-mono text-sm font-semibold tabular-nums transition-colors group-hover:border-[var(--stamp)] group-hover:text-[var(--stamp)]"
                >
                  {j.wilaya ?? '••'}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-semibold tracking-tight sm:text-lg">
                    {tj(`items.${j.id}.title`)}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {j.company} · {tj(`items.${j.id}.loc`)}
                  </p>
                </div>
                <div className="text-end">
                  <p className="whitespace-nowrap font-mono text-sm font-medium tabular-nums">
                    {j.salary} <span className="text-muted">{tj('salaryUnit')}</span>
                  </p>
                  <p className="font-mono text-xs tabular-nums text-success">{j.match}%</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── metrics ───────── */
function Metrics() {
  const t = useTranslations('landing.metrics');
  return (
    <section className="border-b border-border bg-surface">
      <dl className={`${SECTION} grid grid-cols-2 gap-y-10 py-14 sm:grid-cols-4`}>
        {METRICS.map((m) => (
          <div key={m.id}>
            <dt className="font-mono text-3xl font-semibold tabular-nums sm:text-4xl">{m.v}</dt>
            <dd className="mt-1 text-xs uppercase tracking-[0.14em] text-muted">{t(m.id)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────── closing ───────── */
function Closing() {
  const t = useTranslations('landing.closing');
  return (
    <section className={`${SECTION} py-24`}>
      <SectionLabel text={t('label')} />
      <h2
        className="mt-5 max-w-[18ch] font-display font-semibold leading-tight tracking-tight"
        style={{ fontSize: 'clamp(2.1rem, 1.3rem + 3vw, 3.75rem)' }}
      >
        {t('titlePre')} <span className="text-accent">{t('titleAccent')}</span> {t('titlePost')}
      </h2>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link
          href="/register"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-fg px-6 py-3 font-medium text-bg transition-opacity hover:opacity-90"
        >
          {t('ctaPrimary')} <ArrowRight size={16} className={FLIP} />
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 rounded-md border border-border-strong px-6 py-3 font-medium transition-colors hover:bg-surface"
        >
          {t('ctaSecondary')}
        </Link>
      </div>
    </section>
  );
}

/* ───────── footer ───────── */
const FOOTER_COLS = [
  { id: 'product', links: ['jobs', 'feed', 'communities', 'ai', 'cv'] },
  { id: 'company', links: ['about', 'careers', 'press', 'brand'] },
  { id: 'resources', links: ['help', 'blog', 'api', 'status'] },
  { id: 'legal', links: ['privacy', 'terms', 'security'] }
] as const;

function Footer() {
  const t = useTranslations('landing.footer');
  return (
    <footer className="border-t border-border">
      <div className={`${SECTION} grid grid-cols-2 gap-10 py-14 lg:grid-cols-6`}>
        <div className="col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-sm bg-fg text-bg">
              <span className="font-display text-sm font-semibold leading-none">W</span>
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">WORK</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t('tagline')}</p>
        </div>
        {FOOTER_COLS.map((c) => (
          <div key={c.id}>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted">{t(c.id)}</p>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l}>
                  <a href="#" className="text-sm text-muted transition-colors hover:text-fg">
                    {t(`links.${l}`)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className={`${SECTION} flex flex-col justify-between gap-2 py-5 text-xs text-muted sm:flex-row`}>
          <p>
            © {new Date().getFullYear()} WORK. {t('rights')}
          </p>
          <p>{t('crafted')}</p>
        </div>
      </div>
    </footer>
  );
}

/* ───────── shared ───────── */
function SectionLabel({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.16em] text-muted">
      <span className="h-px w-6 bg-accent" aria-hidden />
      {text}
    </p>
  );
}
