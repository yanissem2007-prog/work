'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAiUsage } from '@/hooks/useAiUsage';
import { api } from '@/lib/api';

interface AiSettings {
  readProfile: boolean;
  saveChats: boolean;
}
const CHOICES = ['readProfile', 'saveChats'] as const;

/** What the AI tools may use, what they keep, and today's allowance. */
export function AiTab() {
  const t = useTranslations('settings.ai');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const { data: usage } = useAiUsage();
  const { data: saved } = useQuery<AiSettings>({
    queryKey: ['ai-settings'],
    queryFn: async () => (await api.get('/ai/settings')).data.data
  });
  /** The boxes move at once, and back if the change fails. */
  const [draft, setDraft] = useState<AiSettings | null>(null);
  const change = useMutation({
    scope: { id: 'ai-settings' },
    mutationFn: async (next: AiSettings) => (await api.put('/ai/settings', next)).data.data as AiSettings,
    onSuccess: (next) => qc.setQueryData(['ai-settings'], next),
    onError: () => {
      setDraft(null);
      toast.error(tc('actionFailed'));
    }
  });
  const shown = draft ?? saved;
  const erase = useMutation({
    mutationFn: () => api.delete('/ai/conversations'),
    onSuccess: () => {
      toast.success(t('erased'));
      void qc.invalidateQueries({ queryKey: ['ai-conversations'] });
    },
    onError: () => toast.error(tc('actionFailed'))
  });

  return (
    <Card variant="panel" className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{t('title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('hint')}</p>
      </div>
      {shown &&
        CHOICES.map((id) => (
          <label key={id} className="flex min-h-11 items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
              checked={shown[id]}
              onChange={(e) => {
                const next = { ...shown, [id]: e.target.checked };
                setDraft(next);
                change.mutate(next);
              }}
            />
            <span>
              {t(`${id}.label`)}
              <span className="block text-sm text-muted">{t(`${id}.hint`)}</span>
            </span>
          </label>
        ))}
      {usage && <p className="tabular-nums">{t('usage', usage)}</p>}
      <Button variant="danger" loading={erase.isPending} onClick={() => confirm(t('confirmErase')) && erase.mutate()}>
        {t('erase')}
      </Button>
    </Card>
  );
}
