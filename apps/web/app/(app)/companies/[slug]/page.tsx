'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Globe,
  Users2,
  Calendar,
  Star,
  MessageSquarePlus,
  ThumbsUp,
  Sparkles,
  Briefcase
} from 'lucide-react';
import { api } from '@/lib/api';
import { CompanyMark } from '@/components/jobs/CompanyMark';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Stars } from '@/components/freelance/Stars';
import { RatingDistribution } from '@/components/reviews/RatingDistribution';
import { BreakdownBars } from '@/components/reviews/BreakdownBars';
import { ReviewCard, type Review } from '@/components/reviews/ReviewCard';
import { useSalaryFormatter } from '@/components/jobs/JobCard';
import { useMyCompanies } from '@/hooks/useMyCompanies';
import { cn } from '@/lib/utils';
import type { Job } from '@work/types';

interface Company {
  _id: string;
  slug: string;
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  website?: string;
  industry?: string;
  size?: string;
  location?: string;
  foundedYear?: number;
  followersCount?: number;
  jobsCount?: number;
  verified?: boolean;
  demo?: boolean;
  jobs?: Job[];
}

interface Analytics {
  count: number;
  avg: number;
  breakdown: { culture: number; comp: number; worklife: number; management: number; growth: number };
  recommendPct: number;
  distribution: Record<number, number>;
}

type Tab = 'overview' | 'jobs' | 'reviews';

export default function CompanyPage() {
  const { slug } = useParams<{ slug: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const t = useTranslations('companies');
  const tJobs = useTranslations('jobs');
  const tCommon = useTranslations('common');
  const formatSalary = useSalaryFormatter();

  const company = useQuery<Company>({
    queryKey: ['company', slug],
    queryFn: async () => (await api.get(`/companies/${slug}`)).data.data
  });

  const analytics = useQuery<Analytics>({
    queryKey: ['company-reviews-analytics', slug],
    queryFn: async () => (await api.get(`/companies/${slug}/reviews/analytics`)).data.data
  });

  const reviews = useQuery<Review[]>({
    queryKey: ['company-reviews', slug],
    queryFn: async () => (await api.get(`/companies/${slug}/reviews`)).data.data
  });

  const { data: mine = [] } = useMyCompanies();
  const isTeam = mine.some((m) => m.slug === slug);
  const qc = useQueryClient();
  const follow = useMutation({
    mutationFn: async () => api.post(`/companies/${slug}/follow`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company', slug] })
  });

  if (company.isLoading || !company.data)
    return (
      <div className="grid place-items-center py-20">
        <Spinner />
      </div>
    );
  const c = company.data;
  const a = analytics.data;

  return (
    <div className="space-y-6">
      <Link href="/jobs" className="text-xs text-muted hover:text-fg inline-flex items-center gap-1">
        <ArrowLeft size={12} /> {tCommon('back')}
      </Link>

      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl overflow-hidden panel"
      >
        <div className="relative h-32 sm:h-44 overflow-hidden">
          {c.banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.banner} alt="" className="size-full object-cover" />
          ) : null}
        </div>
        <div className="relative px-6 sm:px-8 pb-6">
          <div className="-mt-10 flex items-end justify-between flex-wrap gap-3">
            <div className="size-20 rounded-2xl border-4 border-bg-elev bg-bg overflow-hidden grid place-items-center">
              {c.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logo} alt={c.name} className="size-full object-cover" />
              ) : (
                <Building2 size={28} className="text-muted" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {isTeam && (
                <Button variant="panel" size="sm" asChild>
                  <Link href={`/companies/${slug}/manage`}>{tJobs('manage')}</Link>
                </Button>
              )}
              <Button variant="panel" size="sm" onClick={() => follow.mutate()}>
                {tCommon('follow')}
              </Button>
              <Link href={`/companies/${slug}/review`}>
                <Button variant="accent" size="sm">
                  <MessageSquarePlus size={13} /> {t('writeReview')}
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-4">
            <h1 className="font-display text-3xl tracking-tighter flex items-center gap-2">
              {c.name}
              <CompanyMark company={c} size={18} />
            </h1>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
              {c.industry && <span>{c.industry}</span>}
              {c.size && (
                <span className="flex items-center gap-1">
                  <Users2 size={11} /> {tJobs('employees', { size: c.size })}
                </span>
              )}
              {c.location && (
                <span className="flex items-center gap-1">
                  <MapPin size={11} /> {c.location}
                </span>
              )}
              {c.foundedYear && (
                <span className="flex items-center gap-1">
                  <Calendar size={11} /> {t('founded', { year: c.foundedYear })}
                </span>
              )}
              {c.website && (
                <a
                  href={c.website}
                  target="_blank"
                  rel="noopener"
                  className="text-accent hover:underline inline-flex items-center gap-1"
                >
                  <Globe size={11} /> {t('website')}
                </a>
              )}
            </div>

            {/* At-a-glance ratings */}
            {a && a.count > 0 && (
              <div className="mt-4 inline-flex items-center gap-4 rounded-2xl border border-border bg-bg-elev/60 px-4 py-2.5">
                <div>
                  <p className="font-display text-2xl tracking-tighter tabular-nums">{a.avg.toFixed(1)}</p>
                  <Stars value={Math.round(a.avg)} size={11} />
                </div>
                <div className="h-8 w-px bg-border" />
                <div>
                  <p className="font-display text-2xl tracking-tighter tabular-nums">{a.recommendPct}%</p>
                  <p className="text-2xs text-muted">{t('recommendLabel')}</p>
                </div>
                <div className="h-8 w-px bg-border" />
                <div>
                  <p className="font-display text-2xl tracking-tighter tabular-nums">{a.count}</p>
                  <p className="text-2xs text-muted">{t('reviewsLabel', { count: a.count })}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(
          [
            { id: 'overview', label: t('tabs.overview') },
            { id: 'jobs', label: c.jobs?.length ? t('tabs.jobsCount', { count: c.jobs.length }) : t('tabs.jobs') },
            { id: 'reviews', label: a?.count ? t('tabs.reviewsCount', { count: a.count }) : t('tabs.reviews') }
          ] as { id: Tab; label: string }[]
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn('relative px-4 py-2.5 text-sm transition', active ? 'text-fg' : 'text-muted hover:text-fg')}
            >
              {t.label}
              {active && <motion.span layoutId="company-tab" className="absolute inset-x-2 -bottom-px h-0.5 bg-fg" />}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          <Card variant="panel">
            <h2 className="font-display text-xl tracking-tighter mb-3">{t('about')}</h2>
            <p className="text-sm text-fg-soft whitespace-pre-wrap leading-relaxed">
              {c.description ?? t('noDescription')}
            </p>
          </Card>
          {a && a.count > 0 && (
            <aside className="space-y-3">
              <Card variant="panel">
                <p className="text-eyebrow mb-3">{t('ratingDistribution')}</p>
                <RatingDistribution distribution={a.distribution} count={a.count} />
              </Card>
              <Card variant="panel">
                <p className="text-eyebrow mb-3">{t('breakdown')}</p>
                <BreakdownBars breakdown={a.breakdown} />
              </Card>
            </aside>
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <div className="space-y-3">
          {(c.jobs ?? []).length === 0 && (
            <Card variant="panel" className="text-center py-12">
              <Briefcase size={26} className="mx-auto text-muted" />
              <p className="mt-3 text-muted">{t('noOpenRoles')}</p>
            </Card>
          )}
          {c.jobs?.map((j) => (
            <Link key={j._id} href={`/jobs/${j._id}`}>
              <Card variant="panel" interactive className="flex items-center gap-3 hover-border">
                <Briefcase size={14} className="text-accent shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight">{j.title}</p>
                  <p className="text-2xs text-muted">
                    {j.location ?? (j.remote ? tJobs('remote') : '—')} · {tJobs(`types.${j.type}`)}
                  </p>
                </div>
                {(j.salaryMin || j.salaryMax) && (
                  <Badge variant="soft">{formatSalary(j.salaryMin, j.salaryMax, j.currency)}</Badge>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}

      {tab === 'reviews' && <ReviewsTab slug={slug} reviews={reviews.data ?? []} analytics={a} />}
    </div>
  );
}

function ReviewsTab({ slug, reviews, analytics }: { slug: string; reviews: Review[]; analytics?: Analytics }) {
  const t = useTranslations('companies');
  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-6">
      <aside className="space-y-3 lg:sticky lg:top-4 h-fit">
        <Card variant="panel" className="text-center">
          <p className="text-eyebrow">{t('overall')}</p>
          <p className="mt-2 font-display text-6xl tracking-tightest tabular-nums">
            {(analytics?.avg ?? 0).toFixed(1)}
          </p>
          <div className="mt-1 flex justify-center">
            <Stars value={Math.round(analytics?.avg ?? 0)} size={14} />
          </div>
          <p className="text-2xs text-muted mt-1">{t('reviewsCount', { count: analytics?.count ?? 0 })}</p>
          {analytics && analytics.count > 0 && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-success/10 text-success text-xs">
              <ThumbsUp size={11} /> {t('recommendPct', { pct: analytics.recommendPct })}
            </div>
          )}
        </Card>

        {analytics && analytics.count > 0 && (
          <>
            <Card variant="panel">
              <p className="text-eyebrow mb-3">{t('stars')}</p>
              <RatingDistribution distribution={analytics.distribution} count={analytics.count} />
            </Card>

            <Card variant="panel">
              <p className="text-eyebrow mb-3">{t('breakdown')}</p>
              <BreakdownBars breakdown={analytics.breakdown} />
            </Card>
          </>
        )}

        <Link href={`/companies/${slug}/review`}>
          <Button variant="accent" className="w-full">
            <Sparkles size={13} /> {t('writeReview')}
          </Button>
        </Link>
      </aside>

      <div className="space-y-3">
        {reviews.length === 0 && (
          <Card variant="panel" className="text-center py-16">
            <Star size={26} className="mx-auto text-muted" />
            <p className="mt-3 font-medium">{t('reviewsEmpty')}</p>
            <Link href={`/companies/${slug}/review`} className="text-sm text-accent hover:underline">
              {t('writeReviewLink')}
            </Link>
          </Card>
        )}
        {reviews.map((r) => (
          <ReviewCard key={r._id} review={r} slug={slug} />
        ))}
      </div>
    </div>
  );
}
