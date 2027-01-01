'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { History } from 'lucide-react';
import { toast } from 'sonner';
import type { Cv } from '@work/types';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { formatFull } from '@/lib/utils';

interface Version {
  _id: string;
  title: string;
  template: Cv['template'];
  createdAt: string;
}

/** Earlier states of a CV. Going back keeps the present one, so nothing is lost. */
export function VersionHistory({ cvId, onRestored }: { cvId: string; onRestored: (cv: Cv) => void }) {
  const t = useTranslations('cv.versions');
  const te = useTranslations('cv.editor');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  const { data: versions = [], isSuccess } = useQuery<Version[]>({
    queryKey: ['cv-versions', cvId],
    enabled: open,
    staleTime: 0,
    queryFn: async () => (await api.get(`/cv/${cvId}/versions`)).data.data
  });
  const restore = useMutation({
    mutationFn: async (id: string) => (await api.post(`/cv/${cvId}/versions/${id}/restore`)).data.data as Cv,
    onSuccess: (cv) => {
      onRestored(cv);
      setOpen(false);
      toast.success(t('restored'));
    },
    onError: () => toast.error(tc('actionFailed'))
  });

  return (
    <>
      <Button size="sm" variant="ghost" aria-label={t('title')} onClick={() => setOpen(true)}>
        <History size={14} /> <span className="hidden md:inline">{t('title')}</span>
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={t('title')} description={t('hint')}>
        {isSuccess && versions.length === 0 && <p className="py-6 text-center text-muted">{t('empty')}</p>}
        <ul className="divide-y divide-border">
          {versions.map((v) => (
            <li key={v._id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block">{formatFull(v.createdAt)}</span>
                <span className="block truncate text-sm text-muted">
                  {v.title}, {te(`templates.${v.template}`)}
                </span>
              </span>
              <Button size="sm" variant="panel" disabled={restore.isPending} onClick={() => restore.mutate(v._id)}>
                {t('restore')}
              </Button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
