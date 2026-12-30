'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Search, SlidersHorizontal, Plus, Briefcase, Bookmark } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Sheet } from '@/components/ui/Sheet';
import { JobCard } from '@/components/jobs/JobCard';
import { JobFilters, type Filters } from '@/components/jobs/JobFilters';
import { useAuth } from '@/hooks/useAuth';
import type { Job } from '@work/types';

const DEFAULT: Filters = { type: [], experience: [], remote: false, region: [], skills: [] };

export default function JobsPage() {
  const t = useTranslations('jobs');
  const router = useRouter();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Filters>(DEFAULT);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const params = useMemo(
    () => ({
      q: q || undefined,
      type: filters.type.join(',') || undefined,
      experience: filters.experience.join(',') || undefined,
      remote: filters.remote ? 'true' : undefined,
      region: filters.region.join(',') || undefined,
      skills: filters.skills.join(',') || undefined,
      salaryMin: filters.salaryMin
    }),
    [q, filters]
  );

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery<
    { items: Job[]; cursor?: string },
    Error,
    { pages: { items: Job[]; cursor?: string }[]; pageParams: unknown[] },
    [string, typeof params],
    string | undefined
  >({
    queryKey: ['jobs', params],
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const r = await api.get('/jobs', { params: { ...params, cursor: pageParam } });
      return { items: r.data.data, cursor: r.data.meta?.cursor };
    },
    getNextPageParam: (last) => last.cursor
  });

  const { data: facets } = useQuery({
    queryKey: ['jobs', 'facets', params],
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
            {facets ? t('openRoles', { count: facets.total }) : t('loadingEllipsis')} ·{' '}
            {t('remoteCount', { count: facets?.remote ?? 0 })}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/jobs/saved">
            <Button variant="panel" size="sm">
              <Bookmark size={14} /> {t('saved')}
            </Button>
          </Link>
          <Link href="/jobs/applications">
            <Button variant="panel" size="sm">
              <Briefcase size={14} /> {t('myApplications')}
            </Button>
          </Link>
          {isRecruiter && (
            <Button variant="accent" size="sm" onClick={() => router.push('/jobs/new')}>
              <Plus size={14} /> {t('postJob')}
            </Button>
          )}
        </div>
      </header>

      <div className="flex gap-2">
        <div className="flex-1">
          <Input
            variant="panel"
            leading={<Search size={16} />}
            placeholder={t('search')}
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
          {isLoading && (
            <div className="grid place-items-center py-10">
              <Spinner />
            </div>
          )}
          {!isLoading && jobs.length === 0 && (
            <div className="panel rounded-2xl py-16 text-center">
              <p className="font-medium">{t('emptyFiltered')}</p>
              <p className="text-sm text-muted mt-1">{t('emptyFilteredHint')}</p>
            </div>
          )}

          <motion.div layout className="space-y-3">
            {jobs.map((j) => (
              <JobCard key={j._id} job={j} onClick={() => router.push(`/jobs/${j._id}`)} />
            ))}
          </motion.div>

          <div ref={sentinel} />
          {isFetchingNextPage && (
            <div className="grid place-items-center py-4">
              <Spinner size={18} />
            </div>
          )}
          {!hasNextPage && jobs.length > 0 && (
            <p className="text-center text-2xs text-muted py-6">{t('endOfResults', { count: jobs.length })}</p>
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
