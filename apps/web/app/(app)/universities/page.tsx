'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { University } from '@work/types';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';

export default function UniversitiesPage() {
  const t = useTranslations('universities');
  const { data, isLoading, isError } = useQuery<University[]>({
    queryKey: ['universities'],
    queryFn: async () => (await api.get('/universities')).data.data
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="font-display text-3xl tracking-tight">{t('title')}</h1>
        <p className="mt-2 max-w-xl text-muted">{t('subtitle')}</p>
      </header>
      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {isError && <p className="py-10 text-center text-muted">{t('loadFailed')}</p>}
      {data?.length === 0 && <p className="py-10 text-center text-muted">{t('none')}</p>}
      <ul className="divide-y divide-border">
        {data?.map((u) => (
          <li key={u._id} className="relative flex items-center gap-4 py-4">
            <Avatar src={u.avatar} name={u.universityName} size="lg" />
            <div className="min-w-0">
              <Link
                href={`/profile/${u.handle}`}
                className="text-lg font-medium after:absolute after:inset-0 hover:underline"
              >
                {u.universityName}
              </Link>
              <p className="truncate text-sm text-muted">{[u.location, u.headline].filter(Boolean).join(', ')}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
