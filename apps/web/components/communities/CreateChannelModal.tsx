'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Hash, Megaphone, BookOpen, Calendar } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import type { ChannelType } from '@work/types';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';

const TYPES: { id: ChannelType; icon: LucideIcon }[] = [
  { id: 'text', icon: Hash },
  { id: 'announcement', icon: Megaphone },
  { id: 'resource', icon: BookOpen },
  { id: 'event', icon: Calendar }
];

export function CreateChannelModal({
  open,
  onOpenChange,
  slug,
  onCreated
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  slug: string;
  onCreated: () => void;
}) {
  const t = useTranslations('communities.channelModal');
  const [type, setType] = useState<ChannelType>('text');
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await api.post(`/communities/${slug}/channels`, { name, type, topic });
      onCreated();
      onOpenChange(false);
      setName('');
      setTopic('');
      setType('text');
    } catch (e) {
      toast.error(apiErrorMessage(e, t('createFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t('title')} size="md">
      <div className="space-y-4">
        <div>
          <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('type')}</p>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((ct) => {
              const active = type === ct.id;
              return (
                <button
                  key={ct.id}
                  onClick={() => setType(ct.id)}
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-xl border text-left transition',
                    active ? 'border-accent bg-surface-2' : 'border-border bg-surface'
                  )}
                >
                  <ct.icon size={16} />
                  <div>
                    <p className="font-medium text-sm">{t(`types.${ct.id}.label`)}</p>
                    <p className="text-2xs text-muted">{t(`types.${ct.id}.desc`)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <Input label={t('nameLabel')} value={name} onChange={(e) => setName(e.target.value)} placeholder="general" />
        <Input label={t('topicLabel')} value={topic} onChange={(e) => setTopic(e.target.value)} />
        <Button variant="accent" loading={busy} onClick={submit} disabled={!name.trim()} className="w-full">
          {t('submit')}
        </Button>
      </div>
    </Modal>
  );
}
