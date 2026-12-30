'use client';
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { FileUp } from 'lucide-react';
import { toast } from 'sonner';
import type { Cv } from '@work/types';
import { ScoreBar, StudioPage } from '@/components/ai/StudioPage';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useStudio } from '@/hooks/useStudio';
import { api } from '@/lib/api';
import { cvToText, fileToText } from '@/lib/cvText';

const MIN_TEXT = 120;
const MAX_TEXT = 20_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const CRITERIA = ['structure', 'experience', 'skills', 'language', 'readability', 'ats'] as const;

interface Analysis {
  summary: string;
  score: number;
  criteria: Record<(typeof CRITERIA)[number], { score: number; comment: string }>;
  strengths: string[];
  missing: string[];
  actions: { issue: string; fix: string }[];
}

export default function CvReviewPage() {
  const t = useTranslations('studio.cv');
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [reading, setReading] = useState(false);
  const review = useStudio<{ text: string; targetRole?: string }, Analysis>('cv-analysis');
  const { data: cvs = [] } = useQuery<Cv[]>({
    queryKey: ['cvs'],
    queryFn: async () => (await api.get('/cv')).data.data
  });

  async function readFile(file?: File) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return toast.error(t('tooBig'));
    setReading(true);
    try {
      const content = (await fileToText(file)).trim();
      if (content.length < MIN_TEXT) toast.error(t('noText'));
      else setText(content.slice(0, MAX_TEXT));
    } catch {
      toast.error(t('unreadable'));
    } finally {
      setReading(false);
    }
  }

  return (
    <StudioPage title={t('title')} intro={t('intro')}>
      <form
        className="panel space-y-4 rounded-2xl p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          review.mutate({ text: text.trim(), targetRole: targetRole.trim() || undefined });
        }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,text/plain"
            className="hidden"
            onChange={(e) => {
              void readFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button type="button" variant="panel" loading={reading} onClick={() => fileRef.current?.click()}>
            <FileUp size={16} /> {t('upload')}
          </Button>
          {cvs.length > 0 && (
            <div className="min-w-48">
              <Select
                aria-label={t('pickCv')}
                value=""
                onChange={(e) => {
                  const cv = cvs.find((c) => c._id === e.target.value);
                  if (cv) setText(cvToText(cv).slice(0, MAX_TEXT));
                }}
              >
                <option value="">{t('pickCv')}</option>
                {cvs.map((cv) => (
                  <option key={cv._id} value={cv._id}>
                    {cv.title}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
        <Textarea
          label={t('text')}
          hint={t('privacy')}
          value={text}
          maxLength={MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          className="min-h-56"
        />
        <Input
          label={t('role')}
          placeholder={t('rolePlaceholder')}
          value={targetRole}
          maxLength={120}
          onChange={(e) => setTargetRole(e.target.value)}
        />
        <Button type="submit" variant="accent" loading={review.isPending} disabled={text.trim().length < MIN_TEXT}>
          {t('submit')}
        </Button>
      </form>
      {review.data && <Result analysis={review.data} />}
    </StudioPage>
  );
}

function Result({ analysis }: { analysis: Analysis }) {
  const t = useTranslations('studio.cv');
  return (
    <section aria-live="polite" className="panel rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <p className="text-6xl font-semibold leading-none tracking-tighter tabular-nums">
          {analysis.score}
          <span className="text-xl text-muted">/100</span>
        </p>
        <p className="max-w-xl flex-1 basis-72 leading-relaxed">{analysis.summary}</p>
      </div>

      <div className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {CRITERIA.map((c) => (
          <ScoreBar key={c} label={t(`criteria.${c}`)} {...analysis.criteria[c]} />
        ))}
      </div>

      <h2 className="mt-10 text-xl font-semibold tracking-tighter">{t('actions')}</h2>
      <ol className="mt-3 divide-y divide-border">
        {analysis.actions.map((a) => (
          <li key={a.issue} className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-8">
            <span className="text-muted">{a.issue}</span>
            <span>{a.fix}</span>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <List title={t('strengths')} items={analysis.strengths} />
        <List title={t('missing')} items={analysis.missing} />
      </div>
    </section>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tighter">{title}</h2>
      <ul className="mt-3 list-disc space-y-1.5 ps-5 marker:text-accent">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
