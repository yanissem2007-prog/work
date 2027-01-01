'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Job } from '@work/types';
import { JobPicker } from '@/components/ai/JobPicker';
import { StudioPage } from '@/components/ai/StudioPage';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { useStudio } from '@/hooks/useStudio';
import { api } from '@/lib/api';

const MIN_TEXT = 120;
const MAX_TEXT = 15_000;

interface Reading {
  title: string;
  summary: string;
  /** `known` is null when the AI tools may not read the profile. */
  mustHave: { name: string; known: boolean | null }[];
  niceToHave: string[];
  duties: string[];
  warnings: string[];
  questions: string[];
}

const jobText = (job: Job) =>
  [job.title, job.company?.name, job.location, job.description, (job.skills ?? []).join(', ')]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, MAX_TEXT);

export default function JobAnalysisPage() {
  const t = useTranslations('studio.job');
  const [text, setText] = useState('');
  const analyze = useStudio<{ text: string }, Reading>('job-analysis');

  async function pick(job: Job) {
    try {
      setText(jobText((await api.get(`/jobs/${job._id}`)).data.data));
    } catch {
      toast.error(t('jobMissing'));
    }
  }

  return (
    <StudioPage title={t('title')} intro={t('intro')}>
      <form
        className="panel space-y-5 rounded-2xl p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          analyze.mutate({ text: text.trim() });
        }}
      >
        <Textarea
          label={t('text')}
          hint={t('textHint')}
          value={text}
          maxLength={MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          className="min-h-56"
        />
        <JobPicker onPick={pick} />
        <Button type="submit" variant="accent" loading={analyze.isPending} disabled={text.trim().length < MIN_TEXT}>
          {t('submit')}
        </Button>
      </form>
      {analyze.data && <Result reading={analyze.data} />}
    </StudioPage>
  );
}

function Result({ reading }: { reading: Reading }) {
  const t = useTranslations('studio.job');
  const compared = reading.mustHave.some((s) => s.known !== null);
  const known = reading.mustHave.filter((s) => s.known).length;
  return (
    <section aria-live="polite" className="panel space-y-8 rounded-2xl p-5 sm:p-8">
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tighter">{reading.title}</h2>
        <p className="mt-2 leading-relaxed">{reading.summary}</p>
      </div>
      {reading.warnings.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
          <List title={t('warnings')} items={reading.warnings} />
        </div>
      )}
      <div>
        <h3 className="text-lg font-semibold tracking-tight">{t('mustHave')}</h3>
        <p className="mt-1 text-sm text-muted">
          {compared ? t('known', { known, total: reading.mustHave.length }) : t('notCompared')}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {reading.mustHave.map((skill) => (
            <li
              key={skill.name}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm"
            >
              {skill.known === true && <Check size={14} aria-label={t('have')} className="text-success" />}
              {skill.known === false && <X size={14} aria-label={t('haveNot')} className="text-danger" />}
              {skill.name}
            </li>
          ))}
        </ul>
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <List title={t('niceToHave')} items={reading.niceToHave} />
        <List title={t('duties')} items={reading.duties} />
        <List title={t('questions')} items={reading.questions} />
      </div>
    </section>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <ul className="mt-2 list-disc space-y-1.5 ps-5 marker:text-accent">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
