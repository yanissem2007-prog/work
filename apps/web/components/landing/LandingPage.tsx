'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Search,
  Bell,
  Building2,
  MapPin,
  Globe2,
  CheckCircle2
} from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuthStore } from '@/stores/authStore';
import { HeroSceneClient } from './HeroSceneClient';
import { AlgeriaMap } from './AlgeriaMap';
import { CAPABILITIES, JOBS, HERO_JOB, COMPANIES, METRICS, ALGERIA_STATS } from './landing.data';

const EASE = [0.16, 1, 0.3, 1] as const;
const rise = (d = 0) => ({
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.8, delay: d, ease: EASE }
});

/** Arrows are directional: mirror them when the document runs right-to-left. */
const FLIP = 'rtl:-scale-x-100';

export function LandingPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  useEffect(() => {
    if (token) router.replace('/home');
  }, [token, router]);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-bg text-fg [--rule:color-mix(in_oklch,var(--fg)_12%,transparent)]">
      <Grain />
      <Nav />
      <Hero />
      <Ticker />
      <Capabilities />
      <Algeria />
      <JobsEditorial />
      <Metrics />
      <Closing />
      <Footer />
    </div>
  );
}

/* ───────── grain texture ───────── */
function Grain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[1] opacity-[0.035] mix-blend-overlay"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")"
      }}
    />
  );
}

/* ───────── nav ───────── */
function Nav() {
  const t = useTranslations('landing.nav');
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 16);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);

  const links = [
    { label: t('platform'), href: '#platform' },
    { label: t('algeria'), href: '#algeria' },
    { label: t('jobs'), href: '#jobs' }
  ];

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? 'border-b border-[var(--rule)] bg-bg/70 backdrop-blur-xl' : 'border-b border-transparent'}`}
    >
      <nav className="mx-auto flex h-16 max-w-[1280px] items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-[8px] bg-fg text-bg transition-transform duration-500 group-hover:rotate-[-8deg]">
            <span className="font-display text-sm font-semibold leading-none">W</span>
          </span>
          <span className="font-display text-[1.35rem] font-medium leading-none tracking-tight">WORK</span>
        </Link>
        <div className="ms-2 hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[0.8rem] font-medium tracking-tight text-muted transition-colors hover:text-fg"
            >
              {l.label}
            </a>
          ))}
        </div>
        <div className="ms-auto flex items-center gap-1.5">
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden rounded-full px-4 py-2 text-[0.8rem] font-medium text-fg transition-colors hover:bg-surface sm:inline-flex"
          >
            {t('signIn')}
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-full bg-fg px-4 py-2 text-[0.8rem] font-medium text-bg transition-opacity hover:opacity-90"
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
  const rotating = t.raw('rotating') as string[];
  const [i, setI] = useState(0);

  useEffect(() => {
    const n = rotating.length;
    const id = setInterval(() => setI((v) => (v + 1) % n), 2600);
    return () => clearInterval(id);
  }, [rotating.length]);

  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden border-b border-[var(--rule)] pt-16">
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-90 [mask-image:radial-gradient(80%_75%_at_72%_35%,black,transparent)]">
        <HeroSceneClient />
      </div>
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-50"
        style={{
          background:
            'radial-gradient(50% 45% at 85% 0%, color-mix(in oklch, var(--accent) 18%, transparent), transparent 70%)'
        }}
      />

      <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-5 pb-24 sm:px-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:pb-20">
        <div className="relative z-10 flex flex-col">
          <motion.div
            {...rise(0)}
            className="flex items-center gap-3 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-muted"
          >
            <span style={{ color: 'var(--accent)' }}>(01)</span>
            <span className="h-px w-8 bg-[var(--rule)]" />
            {t('eyebrow')}
          </motion.div>

          <h1
            className="mt-7 font-display font-light leading-[0.9] tracking-[-0.035em]"
            style={{ fontSize: 'clamp(2.75rem, 1.2rem + 7vw, 7.5rem)' }}
          >
            <motion.span {...rise(0.05)} className="block">
              {t('titlePre')}
            </motion.span>
            <span className="relative block h-[1.05em] overflow-hidden">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={rotating[i]}
                  initial={{ y: '110%', opacity: 0, filter: 'blur(8px)' }}
                  animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
                  exit={{ y: '-110%', opacity: 0, filter: 'blur(8px)' }}
                  transition={{ duration: 0.7, ease: EASE }}
                  className="absolute inset-0 italic"
                  style={{ color: 'var(--accent)' }}
                >
                  {rotating[i]}
                </motion.span>
              </AnimatePresence>
            </span>
            <motion.span {...rise(0.1)} className="block">
              {t('titlePost')}
            </motion.span>
          </h1>

          <motion.p
            {...rise(0.2)}
            className="mt-8 max-w-[46ch] text-[1.02rem] leading-relaxed text-muted sm:text-[1.05rem]"
          >
            {t('subtitle')}
          </motion.p>

          <motion.div {...rise(0.28)} className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-fg px-7 py-3.5 text-[0.95rem] font-medium text-bg transition-opacity hover:opacity-90"
            >
              {t('ctaPrimary')} <ArrowRight size={16} className={FLIP} />
            </Link>
            <Link
              href="/jobs"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--rule)] px-7 py-3.5 text-[0.95rem] font-medium transition-colors hover:bg-surface"
            >
              {t('ctaSecondary')}
            </Link>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, rotate: 3 }}
          animate={{ opacity: 1, y: 0, rotate: 1.4 }}
          transition={{ duration: 1, delay: 0.3, ease: EASE }}
          className="relative z-10 hidden lg:block"
        >
          <FloatingCard />
        </motion.div>
      </div>

      <ScrollCue />
    </section>
  );
}

function FloatingCard() {
  const t = useTranslations('landing.hero');
  const tj = useTranslations('landing.jobs');
  // `match` already exists in the shared jobs namespace — no need to duplicate it.
  const tjobs = useTranslations('jobs');
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--rule)] bg-bg-elev/90 backdrop-blur-md shadow-[0_40px_100px_-40px_rgba(0,0,0,0.5)] transition-transform duration-500 hover:rotate-0">
      <div className="flex items-center gap-2 border-b border-[var(--rule)] px-4 py-3">
        <span className="size-2.5 rounded-full bg-danger/60" />
        <span className="size-2.5 rounded-full bg-warning/60" />
        <span className="size-2.5 rounded-full bg-success/60" />
        <div className="ms-3 flex flex-1 items-center gap-2 rounded-full border border-[var(--rule)] bg-surface px-3 py-1.5 text-[0.72rem] text-muted">
          <Search size={12} /> {t('searchPlaceholder')}
        </div>
        <Bell size={15} className="text-muted" />
      </div>
      <div className="space-y-3 p-4">
        <article className="rounded-xl border border-[var(--rule)] bg-surface p-4">
          <div className="flex items-center gap-2.5">
            <span className="size-9 rounded-full bg-grad-accent" />
            <div>
              <p className="flex items-center gap-1 text-sm font-medium">
                {t('card.name')} <CheckCircle2 size={12} style={{ color: 'var(--accent)' }} />
              </p>
              <p className="text-[0.7rem] text-muted">{t('card.role')}</p>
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
        <article className="rounded-xl border border-[var(--rule)] bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--rule)] bg-bg-elev">
              <Building2 size={18} className="text-muted" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{t('card.jobTitle')}</p>
                <span
                  className="rounded-full px-2 py-0.5 text-[0.65rem] font-medium"
                  style={{ background: 'color-mix(in oklch, var(--accent) 14%, transparent)', color: 'var(--accent)' }}
                >
                  {tjobs('match', { n: HERO_JOB.match })}
                </span>
              </div>
              <p className="text-xs text-muted">
                {HERO_JOB.company} · {t('card.location')}
              </p>
              <p className="mt-0.5 text-xs font-medium">
                {HERO_JOB.salary} {tj('salaryUnit')}
              </p>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

function ScrollCue() {
  const t = useTranslations('landing.hero');
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 1.4 }}
      className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-muted sm:flex"
    >
      <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em]">{t('scroll')}</span>
      <motion.span animate={{ y: [0, 6, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}>
        <ArrowDown size={14} />
      </motion.span>
    </motion.div>
  );
}

/* ───────── ticker — roles + real Algerian employers ───────── */
function Ticker() {
  const t = useTranslations('landing.ticker');
  const roles = t.raw('roles') as string[];
  return (
    <section className="space-y-3 overflow-hidden border-b border-[var(--rule)] py-5">
      <div className="flex w-max animate-[marqueeX_38s_linear_infinite] gap-3 pe-3">
        {[...roles, ...roles].map((r, i) => (
          <span
            key={`${r}-${i}`}
            className="whitespace-nowrap rounded-full border border-[var(--rule)] px-4 py-1.5 text-sm text-muted"
          >
            {r}
          </span>
        ))}
      </div>
      {/* Second row drifts the other way — real employers, so the promise feels concrete. */}
      <div className="flex w-max animate-[marqueeXrev_46s_linear_infinite] gap-6 pe-6">
        {[...COMPANIES, ...COMPANIES].map((c, i) => (
          <span
            key={`${c}-${i}`}
            className="whitespace-nowrap font-display text-sm font-medium tracking-tight text-fg/35"
          >
            {c}
          </span>
        ))}
      </div>
      <style jsx>{`
        @keyframes marqueeX {
          to {
            transform: translateX(-50%);
          }
        }
        @keyframes marqueeXrev {
          from {
            transform: translateX(-50%);
          }
          to {
            transform: translateX(0);
          }
        }
      `}</style>
    </section>
  );
}

/* ───────── capabilities — pinned scroll-telling ───────── */
function Capabilities() {
  const t = useTranslations('landing.capabilities');
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setActive(Math.max(0, Math.min(CAPABILITIES.length - 1, Math.floor(v * CAPABILITIES.length))));
  });

  return (
    // Pinned scroll-telling on desktop; a calm stacked list on mobile (no
    // endless empty scroll under the thumb).
    <section id="platform" ref={ref} className="relative lg:h-[340vh]">
      <div className="flex items-center py-20 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden lg:py-0">
        <div className="mx-auto grid w-full max-w-[1280px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
          {/* sticky giant index */}
          <div className="hidden lg:block">
            <Label index="02" text={t('label')} />
            <div className="relative mt-8 h-[40vh]">
              <AnimatePresence mode="popLayout">
                <motion.div
                  key={CAPABILITIES[active].id}
                  initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -30, filter: 'blur(10px)' }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="absolute inset-0"
                >
                  <p
                    className="font-display font-light leading-none text-fg/[0.08]"
                    style={{ fontSize: 'clamp(8rem, 18vw, 16rem)' }}
                  >
                    {CAPABILITIES[active].n}
                  </p>
                  <p className="mt-2 max-w-[40ch] text-lg leading-relaxed text-muted">
                    {t(`items.${CAPABILITIES[active].id}.d`)}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* list */}
          <div className="flex flex-col gap-2">
            <h2
              className="mb-6 font-display font-light leading-[0.95] tracking-[-0.03em]"
              style={{ fontSize: 'clamp(2rem, 1.2rem + 3.5vw, 4rem)' }}
            >
              {t('titleLine1')}
              <br />
              <span className="italic text-muted">{t('titleAccent')}</span> {t('titleLine2')}
            </h2>
            {CAPABILITIES.map((c, idx) => (
              <a
                key={c.id}
                href={c.href}
                className={`group flex items-start gap-5 rounded-2xl border border-transparent p-4 transition-all duration-500 ${active === idx ? 'border-[var(--rule)] bg-surface/50' : 'lg:opacity-50 lg:hover:opacity-100'}`}
              >
                <span
                  className="pt-1.5 font-mono text-xs"
                  style={{ color: active === idx ? 'var(--accent)' : 'var(--muted)' }}
                >
                  {c.n}
                </span>
                <div className="flex-1">
                  <h3 className="font-display text-xl font-medium tracking-tight transition-colors group-hover:text-accent sm:text-2xl">
                    {t(`items.${c.id}.t`)}
                  </h3>
                  <p className="mt-1 max-w-[48ch] text-sm leading-relaxed text-muted lg:hidden">
                    {t(`items.${c.id}.d`)}
                  </p>
                </div>
                <ArrowUpRight
                  size={20}
                  className={`mt-2 shrink-0 text-muted transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-fg ${FLIP}`}
                />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── algeria ───────── */
function Algeria() {
  const t = useTranslations('landing.algeria');
  return (
    <section id="algeria" className="border-y border-[var(--rule)] bg-surface/30">
      <div className="mx-auto grid max-w-[1280px] items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1fr] lg:py-32">
        <div>
          <Label index="03" text={t('label')} />
          <motion.h2
            {...rise(0.05)}
            className="mt-7 font-display font-light leading-[0.95] tracking-[-0.03em]"
            style={{ fontSize: 'clamp(2rem, 1.2rem + 3.5vw, 4.2rem)' }}
          >
            {t('titlePre')}{' '}
            <span className="italic" style={{ color: 'var(--accent)' }}>
              {t('titleAccent')}
            </span>{' '}
            {t('titlePost')}
          </motion.h2>
          <motion.p
            {...rise(0.12)}
            className="mt-6 max-w-[46ch] text-[1.02rem] leading-relaxed text-muted sm:text-[1.05rem]"
          >
            {t('body')}
          </motion.p>
          <motion.div
            {...rise(0.18)}
            className="mt-9 flex flex-wrap gap-x-10 gap-y-4 border-t border-[var(--rule)] pt-7"
          >
            {ALGERIA_STATS.map((s) => (
              <div key={s.id}>
                <p className="font-display text-3xl font-medium tracking-tight">{s.v}</p>
                <p className="mt-0.5 text-xs uppercase tracking-[0.16em] text-muted">{t(`stats.${s.id}`)}</p>
              </div>
            ))}
          </motion.div>
        </div>
        <motion.div {...rise(0.1)} className="relative mx-auto aspect-square w-full max-w-[460px]">
          <AlgeriaMap />
        </motion.div>
      </div>
    </section>
  );
}

/* ───────── jobs ───────── */
function JobsEditorial() {
  const t = useTranslations('landing.jobs');
  return (
    <section id="jobs" className="border-b border-[var(--rule)]">
      <div className="mx-auto max-w-[1280px] px-5 py-24 sm:px-8 lg:py-32">
        <div className="flex items-end justify-between gap-6">
          <div>
            <Label index="04" text={t('label')} />
            <motion.h2
              {...rise(0.05)}
              className="mt-6 font-display font-light tracking-[-0.03em]"
              style={{ fontSize: 'clamp(1.9rem, 1.2rem + 3vw, 3.4rem)' }}
            >
              {t('titlePre')} <span className="italic">{t('titleAccent')}</span>.
            </motion.h2>
          </div>
          <Link
            href="/jobs"
            className="hidden shrink-0 items-center gap-1.5 text-sm text-accent hover:underline sm:inline-flex"
          >
            {t('all')} <ArrowRight size={14} className={FLIP} />
          </Link>
        </div>

        <div className="mt-10 border-t border-[var(--rule)]">
          {JOBS.map((j, i) => (
            <motion.a
              key={j.id}
              href="/jobs"
              {...rise(i * 0.05)}
              className="group grid grid-cols-[1fr_auto] items-center gap-4 border-b border-[var(--rule)] py-5 transition-colors hover:bg-surface/50 sm:grid-cols-[2fr_1.3fr_1fr_auto] sm:px-2"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--rule)] bg-bg-elev">
                  <Building2 size={15} className="text-muted" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-medium tracking-tight sm:text-lg">
                    {t(`items.${j.id}.title`)}
                  </p>
                  {/* Mobile keeps company + salary on one compact line. */}
                  <p className="truncate text-xs text-muted sm:hidden">
                    {j.company} · {j.salary} {t('salaryUnit')}
                  </p>
                </div>
              </div>
              <p className="hidden truncate text-sm text-muted sm:block">{j.company}</p>
              <p className="hidden items-center gap-1.5 text-sm text-muted sm:flex">
                {j.remote ? <Globe2 size={13} className="shrink-0" /> : <MapPin size={13} className="shrink-0" />}
                <span className="truncate">{t(`items.${j.id}.loc`)}</span>
              </p>
              <div className="flex items-center justify-end gap-3">
                <span className="font-display text-base font-medium tracking-tight" style={{ color: 'var(--accent)' }}>
                  {j.match}%
                </span>
                <span className="hidden whitespace-nowrap text-sm font-medium sm:inline">
                  {j.salary} {t('salaryUnit')}
                </span>
                <ArrowUpRight
                  size={18}
                  className={`shrink-0 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg ${FLIP}`}
                />
              </div>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── metrics ───────── */
function Metrics() {
  const t = useTranslations('landing.metrics');
  return (
    <section className="border-b border-[var(--rule)]">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-px overflow-hidden bg-[var(--rule)] sm:grid-cols-4">
        {METRICS.map((m, i) => (
          <motion.div key={m.id} {...rise(i * 0.08)} className="bg-bg px-6 py-12 text-center sm:py-14">
            <p
              className="font-display font-light tracking-tight"
              style={{ fontSize: 'clamp(2.2rem, 1rem + 5vw, 4.5rem)' }}
            >
              {m.v}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted">{t(m.id)}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ───────── closing ───────── */
function Closing() {
  const t = useTranslations('landing.closing');
  return (
    <section className="relative mx-auto max-w-[1280px] px-5 py-28 sm:px-8 lg:py-40">
      <motion.div {...rise()} className="text-center">
        <Label index="05" text={t('label')} center />
        <h2
          className="mx-auto mt-7 max-w-[16ch] font-display font-light leading-[0.92] tracking-[-0.035em]"
          style={{ fontSize: 'clamp(2.3rem, 1.2rem + 6vw, 7rem)' }}
        >
          {t('titlePre')}{' '}
          <span className="italic" style={{ color: 'var(--accent)' }}>
            {t('titleAccent')}
          </span>{' '}
          {t('titlePost')}
        </h2>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-fg px-8 py-4 text-base font-medium text-bg transition-opacity hover:opacity-90"
          >
            {t('ctaPrimary')} <ArrowRight size={17} className={FLIP} />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--rule)] px-8 py-4 text-base font-medium transition-colors hover:bg-surface"
          >
            {t('ctaSecondary')}
          </Link>
        </div>
      </motion.div>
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
    <footer className="border-t border-[var(--rule)]">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-10 px-5 py-16 sm:px-8 lg:grid-cols-6">
        <div className="col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-[7px] bg-fg text-bg">
              <span className="font-display text-sm font-semibold leading-none">W</span>
            </span>
            <span className="font-display text-xl font-medium tracking-tight">WORK</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t('tagline')}</p>
        </div>
        {FOOTER_COLS.map((c) => (
          <div key={c.id}>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted">{t(c.id)}</p>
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
      <div className="overflow-hidden border-t border-[var(--rule)]">
        <p
          className="select-none px-5 py-8 text-center font-display font-light leading-none tracking-[-0.04em] text-fg/[0.06]"
          style={{ fontSize: 'clamp(4rem, 18vw, 16rem)' }}
        >
          WORK
        </p>
      </div>
      <div className="border-t border-[var(--rule)]">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-2 px-5 py-5 text-xs text-muted sm:flex-row sm:px-8">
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
function Label({ index, text, center }: { index: string; text: string; center?: boolean }) {
  return (
    <motion.div
      {...rise()}
      className={`flex items-center gap-3 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-muted ${center ? 'justify-center' : ''}`}
    >
      <span style={{ color: 'var(--accent)' }}>({index})</span>
      <span className="h-px w-8 bg-[var(--rule)]" />
      {text}
    </motion.div>
  );
}
