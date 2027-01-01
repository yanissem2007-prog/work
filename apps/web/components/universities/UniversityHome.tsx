'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CalendarPlus, Pencil, UsersRound } from 'lucide-react';
import type { User } from '@work/types';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { Button } from '@/components/ui/Button';
import { Institution } from './Institution';

/** Home of a university account: what its students see, and what to add to it. */
export function UniversityHome({ user }: { user: User }) {
  const t = useTranslations('universities');
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header>
        <h1 className="font-display text-3xl tracking-tight sm:text-4xl">{user.universityName ?? user.name}</h1>
        <p className="mt-2 max-w-xl text-muted">{t('homeIntro')}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="accent" asChild>
            <Link href="/events/new">
              <CalendarPlus size={16} /> {t('newEvent')}
            </Link>
          </Button>
          <Button variant="panel" onClick={() => setCreating(true)}>
            <UsersRound size={16} /> {t('newCommunity')}
          </Button>
          <Button variant="panel" asChild>
            <Link href="/settings">
              <Pencil size={16} /> {t('editPage')}
            </Link>
          </Button>
        </div>
      </header>
      <Institution handle={user.handle} />
      <CreateCommunityModal
        open={creating}
        onOpenChange={setCreating}
        onCreated={(slug) => router.push(`/communities/${slug}`)}
      />
    </div>
  );
}
