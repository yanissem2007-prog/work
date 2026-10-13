'use client';
import { useQuery } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Post } from '@work/types';
import { api } from '@/lib/api';
import { PostCard } from '@/components/feed/PostCard';
import { Spinner } from '@/components/ui/Spinner';

export default function BookmarksPage() {
  const t = useTranslations('bookmarks');
  const { data: posts = [], isLoading } = useQuery<Post[]>({
    queryKey: ['bookmarks'],
    queryFn: async () => (await api.get('/posts/bookmarks')).data.data
  });

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-3xl tracking-tighter">{t('title')}</h1>
        <p className="text-sm text-muted mt-1">{t('subtitle')}</p>
      </header>

      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {!isLoading && posts.length === 0 && (
        <div className="panel rounded-2xl py-16 text-center">
          <div className="mx-auto size-14 rounded-2xl bg-surface-2 grid place-items-center">
            <Bookmark size={20} className="text-muted" />
          </div>
          <p className="mt-4 font-medium">{t('empty')}</p>
          <p className="text-sm text-muted mt-1">{t('emptyHint')}</p>
        </div>
      )}
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}
