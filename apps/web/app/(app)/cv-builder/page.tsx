'use client';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Copy, Trash2, ExternalLink, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { Cv, CvSectionType } from '@work/types';
import { CvThumbnail } from '@/components/cv/CvThumbnail';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatRelative } from '@/lib/utils';

const SECTION_TYPES: CvSectionType[] = [
  'personal',
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'languages',
  'links'
];

export default function CvDashboardPage() {
  const t = useTranslations('cv.dashboard');
  const tn = useTranslations('nav');
  const tc = useTranslations('common');
  const ts = useTranslations('cv.sectionTypes');
  const te = useTranslations('cv.editor');
  const router = useRouter();
  const language = useLocale();
  const qc = useQueryClient();

  const { data: cvs = [], isLoading } = useQuery<Cv[]>({
    queryKey: ['cvs'],
    queryFn: async () => (await api.get('/cv')).data.data
  });

  const create = useMutation({
    mutationFn: async () =>
      (
        await api.post('/cv', {
          title: t('untitled'),
          language,
          titles: Object.fromEntries(SECTION_TYPES.map((type) => [type, ts(type)]))
        })
      ).data.data as Cv,
    onError: () => toast.error(tc('actionFailed')),
    onSuccess: (cv) => router.push(`/cv-builder/${cv._id}`)
  });

  const duplicate = useMutation({
    mutationFn: (cv: Cv) => api.post(`/cv/${cv._id}/duplicate`, { title: t('copyOf', { title: cv.title }) }),
    onError: () => toast.error(tc('actionFailed')),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cvs'] })
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/cv/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cvs'] })
  });

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-tighter">{tn('cvBuilder')}</h1>
          <p className="text-sm text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button variant="accent" loading={create.isPending} onClick={() => create.mutate()}>
          <Plus size={14} /> {t('newCv')}
        </Button>
      </header>

      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}

      {!isLoading && cvs.length === 0 && (
        <Card variant="panel" className="text-center py-16">
          <div className="mx-auto size-16 rounded-2xl bg-accent grid place-items-center">
            <Sparkles size={22} className="text-accent-fg" />
          </div>
          <h2 className="mt-5 font-display text-2xl tracking-tighter">{t('emptyTitle')}</h2>
          <p className="text-sm text-muted mt-1">{t('emptySubtitle')}</p>
          <Button variant="accent" className="mt-6" onClick={() => create.mutate()}>
            {t('createFirst')}
          </Button>
        </Card>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cvs.map((cv, i) => (
          <motion.div
            key={cv._id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <Card variant="panel" interactive className="group !p-0 overflow-hidden">
              <button
                onClick={() => router.push(`/cv-builder/${cv._id}`)}
                className="block w-full"
                aria-label={cv.title}
              >
                <span className="block border-b border-border">
                  <CvThumbnail cv={cv} />
                </span>
              </button>

              <div className="p-4 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{cv.title}</p>
                  <p className="text-2xs text-muted">{t('edited', { time: formatRelative(cv.lastEditedAt) })}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="soft" className="capitalize">
                    {te(`templates.${cv.template}`)}
                  </Badge>
                </div>
              </div>

              <div className="px-4 pb-4 flex gap-2">
                <Button size="xs" variant="panel" onClick={() => duplicate.mutate(cv)}>
                  <Copy size={11} /> {t('duplicate')}
                </Button>
                {cv.publicSlug && (
                  <a href={`/cv/${cv.publicSlug}`} target="_blank" rel="noopener">
                    <Button size="xs" variant="panel">
                      <ExternalLink size={11} /> {t('open')}
                    </Button>
                  </a>
                )}
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-danger ms-auto"
                  aria-label={tc('delete')}
                  onClick={() => confirm(t('confirmDelete')) && remove.mutate(cv._id)}
                >
                  <Trash2 size={11} />
                </Button>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
