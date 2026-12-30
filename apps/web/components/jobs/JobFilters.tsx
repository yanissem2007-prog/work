'use client';
import { useTranslations } from 'next-intl';
import { Check, X } from 'lucide-react';
import type { JobType, ExperienceLevel } from '@work/types';
import { cn } from '@/lib/utils';
import { WilayaSelect } from './WilayaSelect';

export interface Filters {
  q?: string;
  type: JobType[];
  experience: ExperienceLevel[];
  remote: boolean;
  hybrid: boolean;
  /** Wilaya code, or empty for the whole country. */
  wilaya: string;
  region: string[];
  skills: string[];
  salaryMin?: number;
}

export const NO_FILTERS: Filters = {
  type: [],
  experience: [],
  remote: false,
  hybrid: false,
  wilaya: '',
  region: [],
  skills: []
};

interface Props {
  filters: Filters;
  facets?: {
    total: number;
    remote: number;
    hybrid: number;
    byType: { _id: string; count: number }[];
    byLevel: { _id: string; count: number }[];
    byRegion: { _id: string; count: number }[];
  };
  onChange: (f: Filters) => void;
}

export const JOB_TYPES: JobType[] = ['full-time', 'part-time', 'internship', 'contract'];

export const EXPERIENCE_LEVELS: ExperienceLevel[] = ['intern', 'entry', 'mid', 'senior', 'staff', 'principal'];

export const REGIONS = ['Centre', 'Est', 'Ouest', 'Sud', 'Hauts-Plateaux'] as const;

const TOP_SKILLS = [
  'TypeScript',
  'React',
  'Python',
  'Go',
  'Rust',
  'Swift',
  'Figma',
  'Design Systems',
  'PyTorch',
  'AWS'
];

export function JobFilters({ filters, facets, onChange }: Props) {
  const t = useTranslations('jobs');
  function toggle<T extends string>(key: 'type' | 'experience' | 'region' | 'skills', value: T) {
    const arr = (filters[key] as string[]).includes(value)
      ? (filters[key] as string[]).filter((v) => v !== value)
      : [...(filters[key] as string[]), value];
    onChange({ ...filters, [key]: arr });
  }
  function clear() {
    onChange({ ...NO_FILTERS, q: filters.q });
  }

  const activeCount =
    filters.type.length +
    filters.experience.length +
    filters.region.length +
    filters.skills.length +
    (filters.remote ? 1 : 0) +
    (filters.hybrid ? 1 : 0) +
    (filters.wilaya ? 1 : 0) +
    (filters.salaryMin ? 1 : 0);

  return (
    <aside className="space-y-6 lg:sticky lg:top-24">
      <header className="flex items-center justify-between">
        <p className="text-eyebrow">{t('filters')}</p>
        {activeCount > 0 && (
          <button onClick={clear} className="text-sm text-muted hover:text-fg flex items-center gap-1">
            <X size={11} /> {t('clearFilters', { count: activeCount })}
          </button>
        )}
      </header>

      <WilayaSelect
        label={t('wilaya')}
        emptyLabel={t('anyWilaya')}
        value={filters.wilaya}
        // Remote roles have no wilaya, so the two filters would cancel out.
        onChange={(wilaya) => onChange({ ...filters, wilaya, remote: wilaya ? false : filters.remote })}
      />

      <Section title={t('workplace')}>
        <Chip
          label={t('remote')}
          count={facets?.remote}
          checked={filters.remote}
          onClick={() =>
            onChange({ ...filters, remote: !filters.remote, wilaya: filters.remote ? filters.wilaya : '' })
          }
        />
        <Chip
          label={t('hybrid')}
          count={facets?.hybrid}
          checked={filters.hybrid}
          onClick={() => onChange({ ...filters, hybrid: !filters.hybrid })}
        />
      </Section>

      <Section title={t('jobType')}>
        {JOB_TYPES.map((type) => (
          <Chip
            key={type}
            label={t(`types.${type}`)}
            count={facets?.byType.find((x) => x._id === type)?.count}
            checked={filters.type.includes(type)}
            onClick={() => toggle('type', type)}
          />
        ))}
      </Section>

      <Section title={t('level')}>
        {EXPERIENCE_LEVELS.map((l) => (
          <Chip
            key={l}
            label={t(`levels.${l}`)}
            count={facets?.byLevel.find((x) => x._id === l)?.count}
            checked={filters.experience.includes(l)}
            onClick={() => toggle('experience', l)}
          />
        ))}
      </Section>

      <Section title={t('region')}>
        {REGIONS.map((r) => (
          <Chip
            key={r}
            label={t(`regions.${r}`)}
            count={facets?.byRegion.find((x) => x._id === r)?.count}
            checked={filters.region.includes(r)}
            onClick={() => toggle('region', r)}
          />
        ))}
      </Section>

      <Section title={t('salaryMin')}>
        <div className="px-1">
          <input
            type="range"
            aria-label={t('salaryMin')}
            min={0}
            max={400000}
            step={10000}
            value={filters.salaryMin ?? 0}
            onChange={(e) => onChange({ ...filters, salaryMin: Number(e.target.value) || undefined })}
            className="w-full accent-[var(--accent)]"
          />
          <p className="mt-1 text-sm text-muted tabular-nums">
            {filters.salaryMin ? `${(filters.salaryMin / 1000).toFixed(0)}k+ DA` : t('salaryAny')}
          </p>
        </div>
      </Section>

      <Section title={t('skills')}>
        {TOP_SKILLS.map((s) => (
          <Chip key={s} label={s} checked={filters.skills.includes(s)} onClick={() => toggle('skills', s)} />
        ))}
      </Section>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium mb-2">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({
  label,
  count,
  checked,
  onClick
}: {
  label: string;
  count?: number;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm border transition',
        checked
          ? 'bg-accent/10 border-accent text-accent'
          : 'bg-surface border-border text-fg-soft hover:border-border-strong'
      )}
    >
      {checked && <Check size={11} />}
      {label}
      {count !== undefined && <span className="text-muted tabular-nums">{count}</span>}
    </button>
  );
}
