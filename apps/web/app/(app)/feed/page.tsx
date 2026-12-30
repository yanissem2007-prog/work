'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Clock, Flame, Home, UserPlus2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useInfiniteFeed, type FeedScope } from '@/hooks/useInfiniteFeed';
import { useSocket } from '@/providers/SocketProvider';
import { PostCard } from '@/components/feed/PostCard';
import { PostComposer } from '@/components/feed/PostComposer';
import { Card, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import type { PostTopic, User } from '@work/types';
import { TOPICS } from '@/components/feed/topics';
import Link from 'next/link';

const TABS: { id: FeedScope; labelKey: 'forYou' | 'latest' | 'trending' | 'following'; icon: LucideIcon }[] = [
  { id: 'foryou', labelKey: 'forYou', icon: Home },
  { id: 'home', labelKey: 'latest', icon: Clock },
  { id: 'trending', labelKey: 'trending', icon: Flame },
  { id: 'following', labelKey: 'following', icon: UserPlus2 }
];

export default function FeedPage() {
  const t = useTranslations('feed');
  const [scope, setScope] = useState<FeedScope>('foryou');
  const [topic, setTopic] = useState<PostTopic>();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteFeed(scope, topic);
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
    <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-8">
      <h1 className="sr-only">{t('title')}</h1>
      <div className="space-y-4 relative min-w-0">
        {/* Tabs */}
        <div className="-mx-4 sm:mx-0 px-4 sm:px-0 border-b border-border overflow-x-auto">
          <div className="flex gap-1 pb-2">
            {TABS.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setScope(tab.id)}
                  className={cn(
                    'relative flex items-center gap-2 px-4 py-2 rounded-pill text-sm whitespace-nowrap transition',
                    active ? 'text-bg' : 'text-muted hover:text-fg'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="feed-tab"
                      className="absolute inset-0 rounded-pill bg-fg"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <tab.icon size={15} className="relative z-10" />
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
              className="sticky top-20 z-10 mx-auto block panel rounded-pill px-4 py-2 text-xs font-medium"
            >
              ↑ {t('newPosts', { count: newCount })}
            </motion.button>
          )}
        </AnimatePresence>

        <div className="flex gap-2 overflow-x-auto" role="group" aria-label={t('topic')}>
          {TOPICS.map((id) => (
            <button
              key={id}
              aria-pressed={topic === id}
              onClick={() => setTopic(topic === id ? undefined : id)}
              className={cn(
                'whitespace-nowrap rounded-pill border px-3.5 py-1.5 text-sm transition-colors',
                topic === id ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted hover:text-fg'
              )}
            >
              {t(`topics.${id}`)}
            </button>
          ))}
        </div>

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

        {!isLoading && posts.length === 0 && (
          <div className="panel rounded-2xl px-6 py-12 text-center">
            <p className="font-medium">{t('emptyTitle')}</p>
            <p className="mt-1 text-sm text-muted">{t(scope === 'following' ? 'emptyFollowing' : 'emptyHint')}</p>
          </div>
        )}

        <div ref={sentinel} />
        {isFetchingNextPage && (
          <div className="grid place-items-center py-6">
            <Spinner size={20} />
          </div>
        )}
        {!hasNextPage && posts.length > 0 && (
          <p className="text-center text-sm text-muted py-6">{t('caughtUp', { count: posts.length })}</p>
        )}
      </div>

      <aside className="hidden lg:flex flex-col gap-4 sticky top-24 h-fit">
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

/** Tags really used in public posts over the last month. */
function TrendingTopics() {
  const t = useTranslations('feed');
  const { data } = useQuery<{ tag: string; count: number }[]>({
    queryKey: ['feed-tags'],
    queryFn: async () => (await api.get('/posts/tags')).data.data
  });
  if (!data?.length) return null;
  return (
    <Card variant="panel" size="md">
      <CardTitle className="text-base">{t('tagsTitle')}</CardTitle>
      <ul className="mt-3">
        {data.map(({ tag, count }) => (
          <li key={tag}>
            <Link
              href={`/search?q=${encodeURIComponent(`#${tag}`)}`}
              className="-mx-2 flex justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-surface"
            >
              #{tag} <span className="text-muted">{t('postCount', { count })}</span>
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
              <Link href={`/profile/${u.handle}`} className="block truncate text-sm font-medium hover:underline">
                {u.name}
              </Link>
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
