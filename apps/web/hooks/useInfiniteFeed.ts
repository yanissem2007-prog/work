'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Post, PostTopic } from '@work/types';

export type FeedScope = 'foryou' | 'home' | 'trending' | 'following';

interface Page {
  items: Post[];
  cursor?: string;
}

export function useInfiniteFeed(scope: FeedScope = 'foryou', topic?: PostTopic) {
  return useInfiniteQuery<
    Page,
    Error,
    { pages: Page[]; pageParams: unknown[] },
    [string, FeedScope, PostTopic | undefined],
    string | undefined
  >({
    queryKey: ['feed', scope, topic],
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const r = await api.get('/posts/feed', { params: { scope, topic, cursor: pageParam } });
      return { items: r.data.data as Post[], cursor: r.data.meta?.cursor as string | undefined };
    },
    getNextPageParam: (last) => last.cursor
  });
}
