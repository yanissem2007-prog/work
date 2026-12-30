'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Bookmark, Briefcase, Map as MapIcon, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Job } from '@work/types';
import { api } from '@/lib/api';
import { countActive, filtersFromUrl, filtersToParams, NO_FILTERS, RADII, type Filters } from '@/lib/jobSearch';
import { countsOf, type MarketOverview } from '@/lib/market';
import { wilayaName } from '@/lib/wilayas';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Sheet } from '@/components/ui/Sheet';
import { Plate } from '@/components/brand/Plate';
import { JobCard } from '@/components/jobs/JobCard';
import { JobFilters, type JobFacets } from '@/components/jobs/JobFilters';
import { WatchButton } from '@/components/jobs/WatchButton';
import { WilayaMap } from '@/components/map/WilayaMap';
import { useAuthStore } from '@/stores/authStore';
import { useDebounce } from '@/hooks/useDebounce';

interface Page {
  items: Job[];
  cursor?: string;
}

export default function JobsPage() {
  return (
    <Suspense>
      <Jobs />
    </Suspense>
  );
}

/** The URL is the only copy of the filters; this reads it and writes it back. */
function useJobFilters() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const filters = filtersFromUrl(new URLSearchParams(params));
  const setFilters = useCallback(
    (next: Filters) => {
      const query = new URLSearchParams(filtersToParams(next)).toString();
      router.replace(query ? `${path}?${query}` : path, { scroll: false });
    },
    [router, path]
  );
  return [filters, setFilters] as const;
}

function Jobs() {
  const t = useTranslations('jobs');
  const locale = useLocale();
  const [filters, setFilters] = useJobFilters();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(true);
  const user = useAuthStore((s) => s.user);
  // On a phone, someone who already chose a place wants the jobs first.
  useEffect(() => {
    if (window.innerWidth < 1024 && new URLSearchParams(window.location.search).has('wilaya')) setMapOpen(false);
  }, []);
  const params = filtersToParams(filters);

  // Typing stays local and reaches the URL once it settles.
  const [text, setText] = useState(filters.q);
  const settled = useDebounce(text, 300);
  useEffect(() => {
    if (settled !== filters.q) setFilters({ ...filters, q: settled });
    // Only a settled keystroke may write; other filter changes keep `q` as is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  const { data: overview } = useQuery({
    queryKey: ['market'],
    queryFn: async () => (await api.get('/wilayas')).data.data as MarketOverview
  });
  const { data: facets } = useQuery({
    queryKey: ['jobs', 'facets', params],
    queryFn: async () => (await api.get('/jobs/facets', { params })).data.data as JobFacets,
    placeholderData: keepPreviousData
  });
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, refetch } = useInfiniteQuery({
    queryKey: ['jobs', params],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }): Promise<Page> => {
      const r = await api.get('/jobs', { params: { ...params, cursor: pageParam } });
      return { items: r.data.data, cursor: r.data.meta?.cursor };
    },
    getNextPageParam: (last) => last.cursor
  });
  const jobs = data?.pages.flatMap((p) => p.items) ?? [];

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinel.current || !hasNextPage) return;
    const obs = new IntersectionObserver(([e]) => e.isIntersecting && fetchNextPage(), { rootMargin: '600px 0px' });
    obs.observe(sentinel.current);
    return () => obs.disconnect();
  }, [hasNextPage, fetchNextPage]);

  const { wilaya } = filters;
  const here = overview?.wilayas.find((w) => w.code === wilaya);
  const isRecruiter = user?.role === 'recruiter' || user?.role === 'company';
  const active = countActive(filters);

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex items-center gap-5">
          {wilaya && <Plate size="xl">{wilaya}</Plate>}
          <div>
            <h1 className="font-display text-[length:clamp(3rem,7vw,6rem)] leading-[0.9]">
              {wilaya ? wilayaName(wilaya, locale) : t('title')}
            </h1>
            <p className="mt-1 text-lg text-muted" aria-live="polite">
              {facets ? t('openRoles', { count: facets.total }) : t('loadingEllipsis')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {wilaya && <WatchButton wilaya={wilaya} />}
          {user && (
            <>
              <Button variant="panel" asChild>
                <Link href="/jobs/saved">
                  <Bookmark size={16} /> {t('saved')}
                </Link>
              </Button>
              <Button variant="panel" asChild>
                <Link href="/jobs/applications">
                  <Briefcase size={16} /> {t('myApplications')}
                </Link>
              </Button>
            </>
          )}
          {isRecruiter && (
            <Button variant="accent" asChild>
              <Link href="/jobs/new">
                <Plus size={16} /> {t('postJob')}
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Input
            leading={<Search size={18} />}
            placeholder={t('search')}
            aria-label={t('search')}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Button
          variant="panel"
          aria-pressed={mapOpen}
          aria-label={t('map.toggle')}
          onClick={() => setMapOpen((v) => !v)}
        >
          <MapIcon size={17} /> <span className="hidden sm:inline">{t('map.toggle')}</span>
        </Button>
        <Button variant="panel" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={17} /> <span className="hidden sm:inline">{t('filters')}</span>
          {active > 0 && ` ${active}`}
        </Button>
      </div>

      {mapOpen && (
        <section className="grid gap-5 rounded-xl border border-border bg-bg-elev p-3 sm:p-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-8">
          <WilayaMap
            ground="paper"
            label={t('map.label')}
            counts={countsOf(overview)}
            selected={wilaya ?? null}
            // Tapping the chosen wilaya again goes back to the whole country.
            onSelect={(code) => setFilters({ ...filters, wilaya: code === wilaya ? undefined : code })}
          />
          {wilaya ? (
            <div className="flex flex-col gap-5 lg:py-2">
              {here?.medianSalary && (
                <p>
                  <span className="block text-muted">{t('map.median')}</span>
                  <span className="font-display text-4xl">{here.medianSalary.toLocaleString('fr-FR')} DA</span>
                </p>
              )}
              <div>
                <p className="mb-2 text-muted">{t('map.around', { wilaya: wilayaName(wilaya, locale) })}</p>
                <div className="flex flex-wrap gap-2">
                  {RADII.map((km) => (
                    <Choice key={km} on={filters.radius === km} onClick={() => setFilters({ ...filters, radius: km })}>
                      {km === 0 ? t('map.only') : t('map.km', { km })}
                    </Choice>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFilters({ ...filters, wilaya: undefined, radius: 0 })}
                className="inline-flex items-center gap-1.5 self-start font-semibold underline underline-offset-4 hover:no-underline lg:mt-auto"
              >
                <X size={16} /> {t('map.all')}
              </button>
            </div>
          ) : (
            <p className="max-w-[34ch] text-lg lg:py-2">{t('map.hint')}</p>
          )}
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <div className="hidden lg:block">
          <JobFilters filters={filters} facets={facets} onChange={setFilters} />
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex justify-end gap-2">
            <Choice on={filters.sort === 'recent'} onClick={() => setFilters({ ...filters, sort: 'recent' })}>
              {t('sort.recent')}
            </Choice>
            <Choice on={filters.sort === 'salary'} onClick={() => setFilters({ ...filters, sort: 'salary' })}>
              {t('sort.salary')}
            </Choice>
          </div>

          {isLoading && (
            <div className="grid place-items-center py-16">
              <Spinner />
            </div>
          )}
          {isError && (
            <Notice title={t('loadFailed')}>
              <Button variant="panel" onClick={() => refetch()}>
                {t('retry')}
              </Button>
            </Notice>
          )}
          {!isLoading && !isError && jobs.length === 0 && (
            <Notice title={t('emptyFiltered')} hint={t('emptyFilteredHint')}>
              {wilaya && filters.radius < 200 ? (
                <Button variant="accent" onClick={() => setFilters({ ...filters, radius: 200 })}>
                  {t('map.widen')}
                </Button>
              ) : (
                <Button variant="panel" onClick={() => (setText(''), setFilters(NO_FILTERS))}>
                  {t('showAll')}
                </Button>
              )}
            </Notice>
          )}

          {jobs.map((j) => (
            <JobCard key={j._id} job={j} saved={j.saved} />
          ))}

          <div ref={sentinel} />
          {isFetchingNextPage && (
            <div className="grid place-items-center py-4">
              <Spinner size={18} />
            </div>
          )}
        </div>
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} title={t('filters')} side="left">
        <div className="p-1">
          <JobFilters filters={filters} facets={facets} onChange={setFilters} />
        </div>
      </Sheet>
    </div>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
        on ? 'border-fg bg-fg text-bg' : 'border-border-strong text-fg-soft hover:border-fg'
      )}
    >
      {children}
    </button>
  );
}

function Notice({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-bg-elev px-6 py-14 text-center">
      <p className="font-display text-3xl">{title}</p>
      {hint && <p className="mt-2 text-muted">{hint}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
