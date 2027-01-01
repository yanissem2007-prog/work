'use client';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { Interview } from '@work/types';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';

const MODES: Interview['mode'][] = ['online', 'onsite', 'phone'];

/** An instant as the value of a datetime-local field, in the reader's time zone. */
const toLocalInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

interface Props {
  path: string;
  current?: Interview;
  onClose: () => void;
  onSaved: () => void;
}

export function InterviewForm({ path, current, onClose, onSaved }: Props) {
  const t = useTranslations('jobs.interview');
  const tc = useTranslations('common');
  const [at, setAt] = useState(current ? toLocalInput(new Date(current.at)) : '');
  const [mode, setMode] = useState<Interview['mode']>(current?.mode ?? 'online');
  const [place, setPlace] = useState(current?.place ?? '');
  const [note, setNote] = useState(current?.note ?? '');

  const save = useMutation({
    mutationFn: () => api.put(path, { at: new Date(at).toISOString(), mode, place, note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success(t('saved'));
      onSaved();
    },
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  return (
    <form
      className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Input
        label={t('when')}
        type="datetime-local"
        required
        min={toLocalInput(new Date())}
        value={at}
        onChange={(e) => setAt(e.target.value)}
      />
      <Select label={t('how')} value={mode} onChange={(e) => setMode(e.target.value as Interview['mode'])}>
        {MODES.map((m) => (
          <option key={m} value={m}>
            {t(`modes.${m}`)}
          </option>
        ))}
      </Select>
      <div className="sm:col-span-2">
        <Input
          label={t(`places.${mode}`)}
          type={mode === 'online' ? 'url' : mode === 'phone' ? 'tel' : 'text'}
          required
          minLength={3}
          maxLength={300}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <Textarea label={t('note')} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" variant="accent" loading={save.isPending}>
          {t('send')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          {tc('cancel')}
        </Button>
      </div>
    </form>
  );
}
