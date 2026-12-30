'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Globe2 } from 'lucide-react';
import { Plate } from '@/components/brand/Plate';
import { WILAYA_CODES, wilayaName, type WilayaCode } from '@/lib/wilayas';
import { cn } from '@/lib/utils';
import { DEFAULT_WILAYA, jobsIn } from './landing.data';

/** The first screen: every wilaya as a plate. Picking one lists what is open there. */
export function WilayaBoard() {
  const t = useTranslations('landing');
  const locale = useLocale();
  const [code, setCode] = useState<WilayaCode>(DEFAULT_WILAYA);
  const [hovered, setHovered] = useState<WilayaCode | null>(null);
  const jobs = jobsIn(code);
  const local = jobs.filter((j) => j.wilaya).length;

  return (
    <>
      <section className="bg-plate text-plate-ink">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 pb-14 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:pb-20 lg:pt-16">
          <div className="flex flex-col">
            <h1 className="text-balance font-display text-[length:clamp(3.4rem,8.4vw,7.4rem)] leading-[0.88] rtl:leading-[1.1]">
              {t('hero.title')}
            </h1>
            <p className="mt-6 max-w-[38ch] text-lg leading-snug sm:text-xl">{t('hero.subtitle')}</p>
            <div className="mt-8">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-md bg-plate-ink px-6 py-3.5 text-lg font-semibold text-white transition-opacity hover:opacity-85"
              >
                {t('hero.cta')} <ArrowRight size={18} className="rtl:-scale-x-100" />
              </Link>
            </div>
          </div>

          <div>
            {/* Plates read left to right in every language, like the real ones. */}
            <div
              dir="ltr"
              role="group"
              aria-label={t('hero.board')}
              onMouseLeave={() => setHovered(null)}
              className="grid grid-cols-7 gap-1.5 xs:grid-cols-8 lg:gap-2"
            >
              {WILAYA_CODES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={c === code}
                  aria-label={`${c} ${wilayaName(c, locale)}`}
                  onClick={() => setCode(c)}
                  onMouseEnter={() => setHovered(c)}
                  onFocus={() => setHovered(c)}
                  onBlur={() => setHovered(null)}
                  className="rounded-md"
                >
                  <Plate
                    tone={c === code ? 'ink' : 'white'}
                    className={cn('w-full min-w-0 transition-colors sm:h-11', c !== code && 'hover:bg-plate')}
                  >
                    {c}
                  </Plate>
                </button>
              ))}
              <p
                aria-live="polite"
                className="col-span-5 self-center truncate ps-2 font-display text-[1.9rem] leading-[1.3] xs:col-span-6 sm:text-[2.3rem]"
              >
                {wilayaName(hovered ?? code, locale)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="jobs" className="bg-bg-elev">
        <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 sm:py-20">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Plate size="lg">{code}</Plate>
            <h2 className="font-display text-[length:clamp(2rem,1.4rem+2.4vw,3.25rem)] leading-none">
              {local > 0
                ? t('results.local', { count: local, wilaya: wilayaName(code, locale) })
                : t('results.none', { wilaya: wilayaName(code, locale) })}
            </h2>
          </div>
          <ul className="mt-8 border-t-2 border-fg">
            {jobs.map((j) => (
              <li key={j.id} className="border-b border-border">
                <Link
                  href="/jobs"
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 py-5 transition-colors hover:bg-bg sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-3"
                >
                  <Plate className="row-span-2 sm:row-span-1">{j.wilaya ?? <Globe2 size={20} />}</Plate>
                  <span className="min-w-0">
                    <span className="block font-display text-2xl leading-tight sm:text-3xl">
                      {t(`results.items.${j.id}`)}
                    </span>
                    <span className="text-muted">
                      {j.company} · {j.wilaya ? wilayaName(j.wilaya, locale) : t('results.remote')}
                    </span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    <bdi>{j.salary}</bdi> <span className="font-normal text-muted">{t('results.unit')}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-sm text-muted">{t('results.sample')}</p>
            <Link href="/jobs" className="font-semibold underline decoration-2 underline-offset-4 hover:no-underline">
              {t('results.all')}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
