'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, Users2, Globe, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardDescription, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { toast } from 'sonner';
import type { Community, CommunityCategory } from '@work/types';
import { COMMUNITY_CATEGORIES } from '@/lib/communityCategories';
import { apiErrorMessage } from '@/lib/errors';
import { cn, uiLocale } from '@/lib/utils';

export default function CommunitiesPage() {
  const t = useTranslations('communities');
  const router = useRouter();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<CommunityCategory>();
  const [open, setOpen] = useState(false);

  const mine = useQuery<Community[]>({
    queryKey: ['communities', 'mine'],
    queryFn: async () => (await api.get('/communities/mine')).data.data
  });

  const discover = useQuery<Community[]>({
    queryKey: ['communities', 'discover', q, category],
    queryFn: async () => (await api.get('/communities', { params: { q, category } })).data.data
  });

  // Those already joined have their own list above, unless the reader is searching.
  const others = q || category ? discover.data : discover.data?.filter((c) => !c.joined);

  async function join(slug: string) {
    try {
      await api.post(`/communities/${slug}/join`);
      void qc.invalidateQueries({ queryKey: ['communities'] });
      router.push(`/communities/${slug}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('joinFailed')));
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl tracking-tighter">{t('title')}</h1>
          <p className="text-sm text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button variant="accent" onClick={() => setOpen(true)}>
          <Plus size={16} /> {t('create')}
        </Button>
      </header>

      {mine.data && mine.data.length > 0 && (
        <section>
          <p className="text-eyebrow mb-3">{t('yourCommunities')}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {mine.data.map((c) => (
              <CommunityCard key={c._id} c={c} cta={t('open')} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-eyebrow">{t('discover')}</p>
          <div className="w-full max-w-xs">
            <Input
              variant="panel"
              size="sm"
              leading={<Search size={14} />}
              placeholder={t('search')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="mb-5 flex flex-wrap gap-2">
          {COMMUNITY_CATEGORIES.map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => setCategory(category === c ? undefined : c)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm transition-colors',
                category === c ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-border-strong'
              )}
            >
              {t(`categories.${c}`)}
            </button>
          ))}
        </div>
        {discover.isError && <p className="py-10 text-center text-muted">{t('loadFailed')}</p>}
        {others?.length === 0 && <p className="py-10 text-center text-muted">{t('noneFound')}</p>}
        {discover.isLoading && (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        )}
        <motion.div layout className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {others?.map((c) => (
            <CommunityCard
              key={c._id}
              c={c}
              cta={t(c.joined ? 'open' : 'join')}
              onJoin={c.joined ? undefined : () => join(c.slug)}
            />
          ))}
        </motion.div>
      </section>

      <CreateCommunityModal
        open={open}
        onOpenChange={setOpen}
        onCreated={(slug) => router.push(`/communities/${slug}`)}
      />
    </div>
  );
}

function CommunityCard({ c, cta, onJoin }: { c: Community; cta: string; onJoin?: () => void }) {
  const t = useTranslations('communities');
  return (
    <Card variant="panel" interactive className="!p-0 overflow-hidden">
      <div
        className="h-20 relative"
        style={{ background: c.accent ?? 'linear-gradient(120deg, var(--accent), var(--blue))' }}
      >
        {c.banner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.banner} alt="" className="w-full h-full object-cover" />
        ) : null}
      </div>
      <div className="relative p-4 -mt-10">
        <div className="size-14 rounded-2xl bg-bg-elev ring-4 ring-bg-elev grid place-items-center text-xl font-display tracking-tighter mb-3">
          {c.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.icon} alt="" className="size-full rounded-2xl object-cover" />
          ) : (
            c.name.slice(0, 1)
          )}
        </div>
        <CardTitle className="text-base flex items-center gap-1.5">
          {c.name}
          {c.visibility === 'private' ? (
            <Lock size={12} className="text-muted" />
          ) : (
            <Globe size={12} className="text-muted" />
          )}
        </CardTitle>
        <CardDescription className="line-clamp-2 mt-1">{c.description ?? t('defaultDescription')}</CardDescription>
        {c.category && <p className="mt-2 text-sm text-muted">{t(`categories.${c.category}`)}</p>}
        <div className="mt-3 flex items-center justify-between">
          <Badge variant="soft" dot dotColor="var(--accent)">
            <Users2 size={11} /> {c.membersCount.toLocaleString(uiLocale())}
          </Badge>
          {onJoin ? (
            <Button size="sm" variant="accent" onClick={onJoin}>
              {cta}
            </Button>
          ) : (
            <Link href={`/communities/${c.slug}`}>
              <Button size="sm" variant="panel">
                {cta}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
