'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';

const REASONS = ['spam', 'harassment', 'false-information', 'scam', 'other'] as const;

interface Props {
  kind: 'post' | 'comment' | 'user' | 'job';
  targetId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportDialog({ kind, targetId, open, onOpenChange }: Props) {
  const t = useTranslations('moderation');
  const tc = useTranslations('common');
  const [reason, setReason] = useState<(typeof REASONS)[number]>('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      await api.post('/reports', { kind, targetId, reason, details: details.trim() || undefined });
      toast.success(t('sent'));
      onOpenChange(false);
    } catch (e) {
      toast.error(apiErrorMessage(e, tc('actionFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t('reportTitle')} description={t('reportHint')}>
      <fieldset className="space-y-1">
        <legend className="sr-only">{t('reason')}</legend>
        {REASONS.map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface">
            <input
              type="radio"
              name="reason"
              checked={reason === r}
              onChange={() => setReason(r)}
              className="size-4 accent-[var(--accent)]"
            />
            {t(`reasons.${r}`)}
          </label>
        ))}
      </fieldset>
      <div className="mt-4">
        <Textarea label={t('details')} value={details} maxLength={1000} onChange={(e) => setDetails(e.target.value)} />
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {tc('cancel')}
        </Button>
        <Button variant="accent" loading={busy} onClick={send}>
          {t('send')}
        </Button>
      </div>
    </Modal>
  );
}
