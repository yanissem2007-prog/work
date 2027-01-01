'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Search, SlidersHorizontal, Plus, Briefcase, Bookmark } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Sheet } from '@/components/ui/Sheet';
import { AlertButton } from '@/components/jobs/JobAlerts';
import { JobCard } from '@/components/jobs/JobCard';
import { JobFilters, NO_FILTERS, type Filters } from '@/components/jobs/JobFilters';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import type { Job } from '@work/types';

/** A link such as /jobs?q=react&wilaya=16&hybrid=true opens with those filters on. */
function filtersFromUrl(): Filters {
  const p = new URLSearchParams(window.location.search);
  const list = <T extends string>(key: string) => (p.get(key)?.split(',').filter(Boolean) ?? []) as T[];
  return {
    type: list('type'),
    experience: list('experience'),
    region: list('region'),
    skills: list('skills'),
    wilaya: p.get('wilaya') ?? '',
    remote: p.get('remote') === 'true',
    hybrid: p.get('hybrid') === 'true',
    salaryMin: Number(p.get('salaryMin')) || undefined
  };
}

export default function JobsPage() {
  const t = useTranslations('jobs');
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [ready, setReady] = useState(false);
  const search = useDebounce(q, 300);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const params = useMemo(
    () => ({
      q: search.trim() || undefined,
      type: filters.type.join(',') || undefined,
      experience: filters.experience.join(',') || undefined,
      remote: filters.remote ? 'true' : undefined,
      hybrid: filters.hybrid ? 'true' : undefined,
      wilaya: filters.wilaya || undefined,
      region: filters.region.join(',') || undefined,
      skills: filters.skills.join(',') || undefined,
      salaryMin: filters.salaryMin
    }),
    [search, filters]
  );

  const query = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(params).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]]))
      ) as Record<string, string>,
    [params]
  );

  useEffect(() => {
    setQ(new URLSearchParams(window.location.search).get('q') ?? '');
    setFilters(filtersFromUrl());
    setReady(true);
  }, []);

  // Keep the address shareable, without adding a history entry per keystroke.
  useEffect(() => {
    if (!ready) return;
    const search = new URLSearchParams(query).toString();
    window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname);
  }, [query, ready]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending, isError, refetch } = useInfiniteQuery<
    { items: Job[]; cursor?: string },
    Error,
    { pages: { items: Job[]; cursor?: string }[]; pageParams: unknown[] },
    [string, typeof params],
    string | undefined
  >({
    queryKey: ['jobs', params],
    enabled: ready,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const r = await api.get('/jobs', { params: { ...params, cursor: pageParam } });
      return { items: r.data.data, cursor: r.data.meta?.cursor };
    },
    getNextPageParam: (last) => last.cursor
  });

  const { data: facets } = useQuery({
    queryKey: ['jobs', 'facets', params],
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get('/jobs/facets', { params })).data.data
  });

  useEffect(() => {
    if (!sentinel.current || !hasNextPage) return;
    const obs = new IntersectionObserver(([e]) => e.isIntersecting && fetchNextPage(), { rootMargin: '600px 0px' });
    obs.observe(sentinel.current);
    return () => obs.disconnect();
  }, [hasNextPage, fetchNextPage]);

  const jobs = data?.pages.flatMap((p) => p.items) ?? [];
  const isRecruiter = user?.role === 'recruiter' || user?.role === 'company';

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-3xl tracking-tighter">{t('title')}</h1>
          <p className="text-sm text-muted mt-1">
            {facets ? t('openRoles', { count: facets.total }) : t('loadingEllipsis')}
          </p>
        </div>
        {user && (
          <div className="flex flex-wrap gap-2">
            <Button variant="panel" size="sm" asChild>
              <Link href="/jobs/saved">
                <Bookmark size={14} /> {t('saved')}
              </Link>
            </Button>
            <Button variant="panel" size="sm" asChild>
              <Link href={isRecruiter ? '/jobs/manage' : '/jobs/applications'}>
                <Briefcase size={14} /> {t(isRecruiter ? 'manage' : 'myApplications')}
              </Link>
            </Button>
            {isRecruiter && (
              <Button variant="accent" size="sm" asChild>
                <Link href="/jobs/new">
                  <Plus size={14} /> {t('postJob')}
                </Link>
              </Button>
            )}
          </div>
        )}
      </header>

      <div className="flex gap-2">
        <div className="flex-1">
          <Input
            variant="panel"
            leading={<Search size={16} />}
            placeholder={t('search')}
            aria-label={t('search')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Button variant="panel" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={14} /> {t('filters')}
        </Button>
      </div>

      <div className="grid lg:grid-cols-[260px_1fr] gap-6">
        <div className="hidden lg:block">
          <JobFilters filters={filters} facets={facets} onChange={setFilters} />
        </div>

        <div className="space-y-3 min-w-0">
          {user && <AlertButton query={query} />}
          {isPending && (
            <div className="grid place-items-center py-10">
              <Spinner />
            </div>
          )}
          {isError && (
            <div className="panel rounded-2xl py-16 text-center">
              <p className="font-medium">{t('loadFailed')}</p>
              <Button variant="panel" size="sm" className="mt-4" onClick={() => refetch()}>
                {t('retry')}
              </Button>
            </div>
          )}
          {!isPending && !isError && jobs.length === 0 && (
            <div className="panel rounded-2xl py-16 text-center">
              <p className="font-medium">{t('emptyFiltered')}</p>
              <p className="text-sm text-muted mt-1">{t('emptyFilteredHint')}</p>
            </div>
          )}

          <div className="space-y-3">
            {jobs.map((j) => (
              <JobCard key={j._id} job={j} />
            ))}
          </div>

          <div ref={sentinel} />
          {isFetchingNextPage && (
            <div className="grid place-items-center py-4">
              <Spinner size={18} />
            </div>
          )}
          {!hasNextPage && jobs.length > 0 && (
            <p className="text-center text-sm text-muted py-6">{t('endOfResults', { count: jobs.length })}</p>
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
