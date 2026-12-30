'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';
import type { CommunityCategory } from '@work/types';
import { CategorySelect } from './CategorySelect';

const ACCENTS = ['var(--accent)', 'var(--blue)', 'var(--success)', 'var(--warning)', 'var(--danger)'];

export function CreateCommunityModal({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (slug: string) => void;
}) {
  const t = useTranslations('communities.createModal');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [category, setCategory] = useState<CommunityCategory>('computer-science');
  const [busy, setBusy] = useState(false);

  function autoSlug(v: string) {
    setName(v);
    if (!slug || slug === slugify(name)) setSlug(slugify(v));
  }

  async function create() {
    if (!name.trim() || !slug.trim()) return;
    setBusy(true);
    try {
      const r = await api.post('/communities', { name, slug, description, accent, visibility, category });
      onCreated(r.data.data.slug);
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('createFailed')));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setName('');
    setSlug('');
    setDescription('');
    setAccent(ACCENTS[0]);
    setVisibility('public');
  }

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
      title={t('title')}
      description={t('description')}
      size="md"
    >
      <div className="space-y-4">
        <div className="relative">
          <div className="h-24 rounded-xl border border-border overflow-hidden" style={{ background: accent }} />
          <div className="absolute -bottom-7 left-4 size-16 rounded-2xl bg-bg-elev ring-4 ring-bg-elev grid place-items-center font-display text-2xl tracking-tighter">
            {name.slice(0, 1).toUpperCase() || 'C'}
          </div>
        </div>

        <div className="pt-10 grid sm:grid-cols-2 gap-3">
          <Input
            label={t('nameLabel')}
            value={name}
            onChange={(e) => autoSlug(e.target.value)}
            placeholder={t('namePlaceholder')}
          />
          <Input
            label={t('slugLabel')}
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            leading={<span className="text-muted text-xs">/communities/</span>}
            placeholder="frontend-cult"
          />
        </div>

        <CategorySelect value={category} onChange={setCategory} />

        <Textarea
          placeholder={t('descriptionPlaceholder')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="min-h-20"
        />

        <div>
          <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('accent')}</p>
          <div className="flex gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a}
                onClick={() => setAccent(a)}
                className={cn(
                  'size-8 rounded-full border-2 transition',
                  accent === a ? 'border-fg scale-110' : 'border-transparent'
                )}
                style={{ background: a }}
                aria-label={a}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('visibility')}</p>
          <div className="grid grid-cols-2 gap-2">
            {(['public', 'private'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setVisibility(v)}
                className={cn(
                  'rounded-xl border p-3 text-left text-sm transition',
                  visibility === v ? 'border-accent bg-surface-2' : 'border-border bg-surface'
                )}
              >
                <p className="font-medium capitalize">{t(v)}</p>
                <p className="text-2xs text-muted">{v === 'public' ? t('publicHint') : t('privateHint')}</p>
              </button>
            ))}
          </div>
        </div>

        <Button
          variant="accent"

          className="w-full"
          loading={busy}
          onClick={create}
          disabled={!name.trim() || !slug.trim()}
        >
          {t('submit')}
        </Button>
      </div>
    </Modal>
  );
}

function slugify(v: string) {
  return v
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}
