'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { uploadImage } from '@/lib/upload';

export function PhotoField({ value, onChange }: { value?: string; onChange: (url: string) => void }) {
  const t = useTranslations('cv.sectionEditor');
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file));
    } catch {
      toast.error(t('photoFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
      {value && <Avatar src={value} name="" size="lg" />}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Button size="sm" variant="panel" loading={busy} onClick={() => input.current?.click()}>
        {t(value ? 'changePhoto' : 'addPhoto')}
      </Button>
      {value && (
        <Button size="sm" variant="ghost" onClick={() => onChange('')}>
          {t('remove')}
        </Button>
      )}
    </div>
  );
}
