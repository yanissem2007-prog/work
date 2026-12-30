'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import type { Job } from '@work/types';
import { StudioPage } from '@/components/ai/StudioPage';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useDebounce } from '@/hooks/useDebounce';
import { useStudio } from '@/hooks/useStudio';
import { api } from '@/lib/api';
import { letterKey } from '@/lib/letterDraft';

const TONES = ['formal', 'warm', 'direct'] as const;
type Tone = (typeof TONES)[number];

interface Letter {
  letter: string;
  tips: string[];
}

export default function CoverLetterPage() {
  const t = useTranslations('studio.letter');
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [tone, setTone] = useState<Tone>('formal');
  const [notes, setNotes] = useState('');
  const [letter, setLetter] = useState('');
  const write = useStudio<{ jobId: string; tone: Tone; notes?: string }, Letter>('cover-letter');

  // Opened from a job page with ?job=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('job');
    if (!id) return;
    api
      .get(`/jobs/${id}`)
      .then((r) => setJob(r.data.data))
      .catch(() => toast.error(t('jobMissing')));
  }, [t]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  }

  function useInApplication() {
    if (!job) return;
    sessionStorage.setItem(letterKey(job._id), letter);
    router.push(`/jobs/${job._id}`);
  }

  return (
    <StudioPage title={t('title')} intro={t('intro')}>
      <div className="panel space-y-5 rounded-2xl p-5 sm:p-6">
        {job ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{job.title}</p>
              <p className="text-sm text-muted">{job.company?.name}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setJob(null)}>
              {t('changeJob')}
            </Button>
          </div>
        ) : (
          <JobPicker onPick={setJob} />
        )}
        <Select label={t('tone')} value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
          {TONES.map((v) => (
            <option key={v} value={v}>
              {t(`tones.${v}`)}
            </option>
          ))}
        </Select>
        <Textarea
          label={t('notes')}
          hint={t('notesHint')}
          value={notes}
          maxLength={1000}
          onChange={(e) => setNotes(e.target.value)}
        />
        <Button
          variant="accent"
          disabled={!job}
          loading={write.isPending}
          onClick={() =>
            job &&
            write.mutate(
              { jobId: job._id, tone, notes: notes.trim() || undefined },
              { onSuccess: (data) => setLetter(data.letter) }
            )
          }
        >
          {t(letter ? 'rewrite' : 'submit')}
        </Button>
      </div>

      {letter && (
        <section aria-live="polite" className="panel space-y-4 rounded-2xl p-5 sm:p-6">
          <Textarea
            label={t('result')}
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            className="min-h-96 leading-relaxed"
          />
          {!!write.data?.tips.length && (
            <ul className="list-disc space-y-1 ps-5 text-sm marker:text-accent">
              {write.data.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="accent" onClick={useInApplication} disabled={!job}>
              {t('use')}
            </Button>
            <Button variant="panel" onClick={copy}>
              {t('copy')}
            </Button>
          </div>
        </section>
      )}
    </StudioPage>
  );
}

function JobPicker({ onPick }: { onPick: (job: Job) => void }) {
  const t = useTranslations('studio.letter');
  const [q, setQ] = useState('');
  const search = useDebounce(q.trim(), 300);
  const { data: jobs = [] } = useQuery<Job[]>({
    queryKey: ['job-picker', search],
    queryFn: async () => (await api.get('/jobs', { params: { q: search || undefined, limit: 5 } })).data.data
  });
  return (
    <div>
      <Input label={t('job')} leading={<Search size={16} />} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-2">
        {jobs.map((job) => (
          <li key={job._id}>
            <button onClick={() => onPick(job)} className="w-full rounded-lg px-3 py-2 text-start hover:bg-surface">
              {job.title} <span className="text-sm text-muted">{job.company?.name}</span>
            </button>
          </li>
        ))}
        {search && jobs.length === 0 && <li className="px-3 py-2 text-sm text-muted">{t('noJob')}</li>}
      </ul>
    </div>
  );
}
