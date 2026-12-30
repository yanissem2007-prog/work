'use client';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { FileText, Upload, Loader2 } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import type { Cv, Job } from '@work/types';
import { useQuery } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { uploadFile } from '@/lib/upload';
import { letterKey } from '@/lib/letterDraft';
import { useSalaryFormatter } from './JobCard';
import { apiErrorMessage } from '@/lib/errors';

const MAX_CV_BYTES = 10 * 1024 * 1024;
const MAX_LETTER = 4000;

interface Props {
  job: Job;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onApplied: () => void;
}

export function ApplyDrawer({ job, open, onOpenChange, onApplied }: Props) {
  const t = useTranslations('jobs');
  const formatSalary = useSalaryFormatter();
  const user = useAuthStore((s) => s.user);
  const fileRef = useRef<HTMLInputElement>(null);
  const [cvUrl, setCvUrl] = useState('');
  const [cvName, setCvName] = useState('');
  const [workCv, setWorkCv] = useState('');
  const { data: cvs = [] } = useQuery<Cv[]>({
    queryKey: ['cvs'],
    enabled: open,
    queryFn: async () => (await api.get('/cv')).data.data
  });
  // Prefilled when the letter was written in the AI studio.
  const [coverLetter, setCoverLetter] = useState('');
  useEffect(() => {
    const draft = open && sessionStorage.getItem(letterKey(job._id));
    if (draft) setCoverLetter(draft.slice(0, MAX_LETTER));
  }, [open, job._id]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function upload(file: File) {
    if (file.size > MAX_CV_BYTES) return toast.error(t('applyForm.tooBig'));
    setUploading(true);
    try {
      setCvUrl(await uploadFile(file, 'cvs'));
      setCvName(file.name);
      setWorkCv('');
    } catch (e) {
      toast.error(apiErrorMessage(e, t('applyForm.uploadFailed')));
    } finally {
      setUploading(false);
    }
  }

  /** A CV made on WORK is sent as its public link. */
  async function publishedCvUrl() {
    const { data } = await api.post(`/cv/${workCv}/publish`);
    return `${window.location.origin}/cv/${data.data.publicSlug}`;
  }

  async function submit() {
    setSubmitting(true);
    try {
      const cv = workCv ? await publishedCvUrl() : cvUrl;
      await api.post(`/jobs/${job._id}/apply`, { cvUrl: cv || undefined, coverLetter: coverLetter || undefined });
      toast.success(t('applyForm.sent'));
      sessionStorage.removeItem(letterKey(job._id));
      onApplied();
      onOpenChange(false);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('applyForm.failed')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('applyForm.title', { title: job.title })}
      side="right"
      size="lg"
    >
      <div className="space-y-5 px-1">
        <div className="panel rounded-2xl p-4 flex items-center gap-3">
          <Avatar src={user?.avatar} name={user?.name ?? t('applyForm.you')} ring />
          <div>
            <p className="font-medium text-sm">{user?.name}</p>
            <p className="text-xs text-muted">{user?.headline ?? `@${user?.handle}`}</p>
          </div>
        </div>

        <section>
          <p className="text-eyebrow mb-2">{t('applyForm.position')}</p>
          <div className="panel rounded-2xl p-4">
            <p className="font-medium">{job.title}</p>
            <p className="text-sm text-muted">
              {job.company?.name} · {job.location ?? (job.remote ? t('remote') : '—')}
            </p>
            {(job.salaryMin || job.salaryMax) && (
              <p className="mt-1 text-sm font-medium">{formatSalary(job.salaryMin, job.salaryMax, job.currency)}</p>
            )}
          </div>
        </section>

        <section>
          <p className="text-eyebrow mb-2">{t('applyForm.cv')}</p>
          {cvs.length > 0 && (
            <div className="mb-3">
              <Select
                aria-label={t('applyForm.workCv')}
                value={workCv}
                onChange={(e) => {
                  setWorkCv(e.target.value);
                  setCvUrl('');
                  setCvName('');
                }}
              >
                <option value="">{t('applyForm.workCv')}</option>
                {cvs.map((cv) => (
                  <option key={cv._id} value={cv._id}>
                    {cv.title}
                  </option>
                ))}
              </Select>
              {workCv && <p className="mt-1.5 text-sm text-muted">{t('applyForm.workCvHint')}</p>}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full panel rounded-2xl p-4 flex items-center gap-3 text-start hover:bg-surface-2 transition"
          >
            <div className="size-10 rounded-xl bg-accent grid place-items-center shrink-0">
              {uploading ? (
                <Loader2 size={16} className="animate-spin text-accent-fg" />
              ) : (
                <FileText size={16} className="text-accent-fg" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{cvName || t('applyForm.uploadCv')}</p>
              <p className="text-2xs text-muted">{t('applyForm.cvHint')}</p>
            </div>
            <Upload size={14} className="text-muted" />
          </button>
        </section>

        <section>
          <p className="text-eyebrow mb-2">{t('applyForm.coverLetter')}</p>
          <Textarea
            value={coverLetter}
            maxLength={MAX_LETTER}
            aria-label={t('applyForm.coverLetter')}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder={
              job.company?.name
                ? t('applyForm.coverLetterPlaceholder', { company: job.company.name })
                : t('applyForm.coverLetterPlaceholderGeneric')
            }
            className="min-h-40"
          />
          <p className="mt-1 text-2xs text-muted text-right">
            {coverLetter.length} / {MAX_LETTER}
          </p>
        </section>

        <Button variant="accent" size="lg" loading={submitting} onClick={submit} className="w-full">
          {t('applyForm.submit')}
        </Button>
      </div>
    </Sheet>
  );
}
