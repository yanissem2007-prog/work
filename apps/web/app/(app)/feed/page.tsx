'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Flame, Home, UserPlus2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useInfiniteFeed } from '@/hooks/useInfiniteFeed';
import { useSocket } from '@/providers/SocketProvider';
import { PostCard } from '@/components/feed/PostCard';
import { PostComposer } from '@/components/feed/PostComposer';
import { Card, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import type { User } from '@work/types';

type Scope = 'home' | 'trending' | 'following';

const TABS: { id: Scope; labelKey: 'forYou' | 'trending' | 'following'; icon: LucideIcon }[] = [
  { id: 'home', labelKey: 'forYou', icon: Home },
  { id: 'trending', labelKey: 'trending', icon: Flame },
  { id: 'following', labelKey: 'following', icon: UserPlus2 }
];

export default function FeedPage() {
  const t = useTranslations('feed');
  const [scope, setScope] = useState<Scope>('home');
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteFeed(scope);
  const sentinel = useRef<HTMLDivElement>(null);
  const [newCount, setNewCount] = useState(0);
  const qc = useQueryClient();
  const socket = useSocket();

  // Infinite scroll observer
  useEffect(() => {
    if (!sentinel.current || !hasNextPage) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) fetchNextPage();
      },
      { rootMargin: '600px 0px' }
    );
    obs.observe(sentinel.current);
    return () => obs.disconnect();
  }, [hasNextPage, fetchNextPage]);

  // Real-time: count incoming posts
  useEffect(() => {
    if (!socket) return;
    const onNew = () => setNewCount((c) => c + 1);
    socket.on('post:new', onNew);
    return () => {
      socket.off('post:new', onNew);
    };
  }, [socket]);

  function loadNew() {
    setNewCount(0);
    qc.invalidateQueries({ queryKey: ['feed', scope] });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const posts = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="space-y-4 relative">
        {/* Tabs */}
        <div className="sticky top-14 z-10 -mx-4 sm:mx-0 px-4 sm:px-0 backdrop-blur-md bg-bg/70 border-b border-border">
          <div className="flex gap-1 py-2">
            {TABS.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setScope(tab.id)}
                  className={cn(
                    'relative flex items-center gap-2 px-4 py-2 rounded-pill text-sm transition',
                    active ? 'text-fg' : 'text-muted hover:text-fg'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="feed-tab"
                      className="absolute inset-0 rounded-pill bg-surface-2 border border-border"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <tab.icon size={14} className="relative z-10" />
                  <span className="relative z-10">{t(tab.labelKey)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence>
          {newCount > 0 && (
            <motion.button
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              onClick={loadNew}
              className="sticky top-14 z-10 mx-auto block panel rounded-pill px-4 py-2 text-xs font-medium"
            >
              ↑ {t('newPosts', { count: newCount })}
            </motion.button>
          )}
        </AnimatePresence>

        <PostComposer />

        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <FeedSkeleton key={i} />
            ))}
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </AnimatePresence>

        <div ref={sentinel} />
        {isFetchingNextPage && (
          <div className="grid place-items-center py-6">
            <Spinner size={20} />
          </div>
        )}
        {!hasNextPage && posts.length > 0 && (
          <p className="text-center text-2xs text-muted py-6">{t('caughtUp', { count: posts.length })}</p>
        )}
      </div>

      <aside className="hidden lg:flex flex-col gap-4 sticky top-4 h-fit">
        <TrendingTopics />
        <SuggestedPeople />
      </aside>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="panel rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

function TrendingTopics() {
  const t = useTranslations('feed');
  const { data } = useQuery<{ skills: Array<{ skill: string; jobMentions: number }> }>({
    queryKey: ['trending'],
    queryFn: async () => (await api.get('/trending')).data.data
  });
  const skills = data?.skills.filter((s) => s.jobMentions > 0).slice(0, 5) ?? [];
  if (skills.length === 0) return null;
  return (
    <Card variant="panel" size="md">
      <CardTitle className="text-base">{t('trending')}</CardTitle>
      <CardDescription className="mt-1">{t('trendingSubtitle')}</CardDescription>
      <ul className="mt-4 space-y-2">
        {skills.map((s) => (
          <li key={s.skill}>
            <Link
              href={`/search?q=${encodeURIComponent(s.skill)}`}
              className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-surface"
            >
              <span className="text-sm">{s.skill}</span>
              <span className="text-xs text-muted">{t('skillJobs', { count: s.jobMentions })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SuggestedPeople() {
  const t = useTranslations('feed');
  const tc = useTranslations('common');
  const { data } = useQuery<User[]>({
    queryKey: ['suggestions'],
    queryFn: async () => (await api.get('/users/suggestions')).data.data
  });
  const qc = useQueryClient();

  async function follow(id: string) {
    await api.post(`/users/follow/${id}`);
    qc.invalidateQueries({ queryKey: ['suggestions'] });
  }

  return (
    <Card variant="panel" size="md">
      <CardTitle className="text-base">{t('suggested')}</CardTitle>
      <ul className="mt-4 space-y-3">
        {data?.map((u) => (
          <li key={u.id} className="flex items-center gap-2">
            <Avatar src={u.avatar} name={u.name} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{u.name}</p>
              <p className="text-2xs text-muted truncate">{u.headline ?? `@${u.handle}`}</p>
            </div>
            <Button size="xs" variant="panel" onClick={() => follow(u.id)}>
              {tc('follow')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
