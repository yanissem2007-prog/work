'use client';
import { useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import type { Job } from '@work/types';
import { WilayaMap } from '@/components/map/WilayaMap';
import { Plate } from '@/components/brand/Plate';
import { useSalaryFormatter } from '@/components/jobs/JobCard';
import { api } from '@/lib/api';
import { countsOf, type MarketOverview } from '@/lib/market';
import { nearest, wilayaName } from '@/lib/wilayas';
import { cn } from '@/lib/utils';
import { DEFAULT_WILAYA, JOBS_SHOWN } from './landing.data';

interface Props {
  overview: MarketOverview | null;
  jobs: Job[] | null;
  wilaya: string;
  onWilaya: (code: string) => void;
}

/** The first screen is the product: the country's open jobs, one tap from any wilaya. */
export function Hero({ overview: initial, jobs: initialJobs, wilaya, onWilaya }: Props) {
  const t = useTranslations('landing');
  const locale = useLocale();
  const [hovered, setHovered] = useState<string | null>(null);

  const { data: overview } = useQuery({
    queryKey: ['market'],
    queryFn: async () => (await api.get('/wilayas')).data.data as MarketOverview,
    initialData: initial ?? undefined
  });
  const counts = countsOf(overview);

  const pointed = hovered ?? wilaya;

  return (
    <section className="bg-plate text-plate-ink">
      <div className="mx-auto max-w-[1720px] px-4 pb-10 sm:px-8 lg:pb-14">
        <h1 className="font-display text-[length:clamp(3.3rem,10.3vw,11.4rem)] leading-[0.84] rtl:text-[length:clamp(3rem,8.6vw,10rem)] rtl:leading-[1.12]">
          {t.rich('hero.title', { line: (chunks) => <span className="block">{chunks}</span> })}
        </h1>

        <div className="mt-6 grid gap-8 lg:mt-9 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-12">
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-4 text-lg font-semibold sm:text-xl">
              <p aria-live="polite">
                {pointed} {wilayaName(pointed, locale)}
                {counts && <span className="font-normal"> · {t('hero.jobs', { count: counts[pointed] ?? 0 })}</span>}
              </p>
              {overview && <p className="hidden font-normal sm:block">{t('hero.total', { count: overview.total })}</p>}
            </div>
            <WilayaMap
              label={t('hero.board')}
              counts={counts}
              selected={wilaya}
              onSelect={onWilaya}
              onHover={setHovered}
            />
          </div>

          <Board
            wilaya={wilaya}
            overview={overview}
            initialJobs={wilaya === DEFAULT_WILAYA ? initialJobs : null}
            onWilaya={onWilaya}
          />
        </div>
      </div>
    </section>
  );
}

interface BoardProps {
  wilaya: string;
  overview?: MarketOverview;
  initialJobs: Job[] | null;
  onWilaya: (code: string) => void;
}

/** What is open in the chosen wilaya, or the closest places where something is. */
function Board({ wilaya, overview, initialJobs, onWilaya }: BoardProps) {
  const t = useTranslations('landing.board');
  const locale = useLocale();
  const format = useFormatter();
  const salaryRange = useSalaryFormatter();
  const name = wilayaName(wilaya, locale);
  const here = overview?.wilayas.find((w) => w.code === wilaya);

  const { data: jobs, isPlaceholderData } = useQuery({
    queryKey: ['landing-jobs', wilaya],
    queryFn: async () => (await api.get('/jobs', { params: { wilaya, limit: JOBS_SHOWN } })).data.data as Job[],
    initialData: initialJobs ?? undefined,
    placeholderData: keepPreviousData
  });

  const neighbours = nearest(wilaya, overview?.wilayas.filter((w) => w.openJobs > 0).map((w) => w.code) ?? []);
  const isEmpty = here ? here.openJobs === 0 : jobs?.length === 0;

  return (
    <div className="flex flex-col rounded-xl border-[3px] border-plate-ink bg-white p-5 sm:p-7">
      <div className="flex items-center gap-4">
        <Plate size="lg">{wilaya}</Plate>
        <div className="min-w-0">
          <h2 className="truncate font-display text-[length:clamp(2.2rem,3.4vw,3.6rem)] leading-none">{name}</h2>
          {here?.medianSalary && <p className="mt-1">{t('median', { amount: format.number(here.medianSalary) })}</p>}
        </div>
      </div>

      {isEmpty ? (
        <div className="mt-6 flex-1 border-t-2 border-plate-ink pt-5">
          <p className="text-xl font-semibold">{t('empty', { wilaya: name })}</p>
          <p className="mt-4">{t('nearest')}</p>
          <ul className="mt-3 space-y-2">
            {neighbours.map((n) => (
              <li key={n.code}>
                <button
                  type="button"
                  onClick={() => onWilaya(n.code)}
                  className="flex w-full items-center gap-4 rounded-md py-1.5 text-start hover:bg-plate/30"
                >
                  <Plate>{n.code}</Plate>
                  <span className="text-xl font-semibold">{wilayaName(n.code, locale)}</span>
                  <span className="ms-auto tabular-nums">{t('km', { km: n.km })}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className={cn('mt-6 flex-1 border-t-2 border-plate-ink', isPlaceholderData && 'opacity-40')}>
          {jobs
            ? jobs.map((j) => (
                <li key={j._id} className="border-b border-plate-ink/20">
                  <Link href={`/jobs/${j._id}`} className="block py-3 hover:bg-plate/30">
                    <span className="block font-display text-2xl leading-tight sm:text-[1.7rem]">{j.title}</span>
                    <span className="flex flex-wrap justify-between gap-x-4">
                      <span className="text-plate-ink/75">{j.company?.name}</span>
                      <span className="font-semibold tabular-nums">
                        {salaryRange(j.salaryMin, j.salaryMax, j.currency)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))
            : Array.from({ length: JOBS_SHOWN }, (_, i) => (
                <li key={i} aria-hidden className="space-y-2 border-b border-plate-ink/20 py-4">
                  <span className="block h-6 w-3/5 animate-pulse rounded bg-plate-ink/10" />
                  <span className="block h-4 w-2/5 animate-pulse rounded bg-plate-ink/10" />
                </li>
              ))}
        </ul>
      )}

      <Link
        href={`/jobs?wilaya=${wilaya}`}
        className="mt-6 inline-flex items-center justify-between gap-3 rounded-md bg-plate-ink px-5 py-4 text-lg font-semibold text-white transition-opacity hover:opacity-85"
      >
        {isEmpty ? t('watch', { wilaya: name }) : t('all', { wilaya: name })}
        <ArrowRight size={20} className="shrink-0 rtl:-scale-x-100" />
      </Link>
      <p className="mt-3 text-sm text-plate-ink/70">{t('demo')}</p>
    </div>
  );
}
