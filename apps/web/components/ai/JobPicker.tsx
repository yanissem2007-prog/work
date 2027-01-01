'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import type { Job } from '@work/types';
import { Input } from '@/components/ui/Input';
import { useDebounce } from '@/hooks/useDebounce';
import { api } from '@/lib/api';

/** Finds one of the open jobs by name. */
export function JobPicker({ onPick }: { onPick: (job: Job) => void }) {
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
