'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { getWilaya, wilayaFromLocation } from '@work/types/wilayas';
import type { ExperienceLevel, Job, JobType } from '@work/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EXPERIENCE_LEVELS, JOB_TYPES, REGIONS } from './JobFilters';
import { WilayaSelect } from './WilayaSelect';

type Workplace = 'onsite' | 'hybrid' | 'remote';

const MIN_DESCRIPTION = 20;
const MAX_DESCRIPTION = 20_000;
const MAX_SKILLS = 20;

export interface JobPayload {
  title: string;
  description: string;
  type: JobType;
  experienceLevel: ExperienceLevel;
  remote: boolean;
  hybrid: boolean;
  location: string | null;
  region: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  responsibilities: string[];
  benefits: string[];
  expiresAt: string | null;
}

interface Props {
  job?: Job;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: (payload: JobPayload) => Promise<void>;
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

const toNumber = (text: string) => (text ? Number(text) : null);

const initialState = (job?: Job) => ({
  title: job?.title ?? '',
  description: job?.description ?? '',
  type: job?.type ?? ('full-time' as JobType),
  experienceLevel: job?.experienceLevel ?? ('mid' as ExperienceLevel),
  workplace: (job?.remote ? 'remote' : job?.hybrid ? 'hybrid' : 'onsite') as Workplace,
  wilaya: wilayaFromLocation(job?.location) ?? '',
  address: job?.location ?? '',
  region: job?.region ?? '',
  salaryMin: job?.salaryMin?.toString() ?? '',
  salaryMax: job?.salaryMax?.toString() ?? '',
  skills: job?.skills ?? [],
  responsibilities: job?.responsibilities?.join('\n') ?? '',
  benefits: job?.benefits?.join('\n') ?? '',
  deadline: job?.expiresAt?.slice(0, 10) ?? ''
});

/** Fields shared by "post a job" and "edit this job". */
export function JobForm({ job, submitLabel, disabled, onSubmit }: Props) {
  const t = useTranslations('jobs');
  const locale = useLocale();
  const [form, setForm] = useState(() => initialState(job));
  const [skill, setSkill] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const min = toNumber(form.salaryMin);
  const max = toNumber(form.salaryMax);
  const salaryError = min && max && min > max ? t('form.salaryOrder') : undefined;
  const isReady =
    form.title.trim().length >= 3 && form.description.trim().length >= MIN_DESCRIPTION && !salaryError && !disabled;

  function addSkill() {
    const value = skill.trim();
    const isNew = value && !form.skills.some((s) => s.toLowerCase() === value.toLowerCase());
    if (isNew && form.skills.length < MAX_SKILLS) set({ skills: [...form.skills, value] });
    setSkill('');
  }

  /** The stored location must name the wilaya: the API reads it from there. */
  function location() {
    const address = form.address.trim();
    const wilaya = getWilaya(form.wilaya)?.fr;
    if (!wilaya || wilayaFromLocation(address) === form.wilaya) return address || null;
    return address ? `${address}, ${wilaya}` : wilaya;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isReady) return;
    setBusy(true);
    await onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      type: form.type,
      experienceLevel: form.experienceLevel,
      remote: form.workplace === 'remote',
      hybrid: form.workplace === 'hybrid',
      location: location(),
      region: form.region || null,
      salaryMin: min,
      salaryMax: max,
      skills: form.skills,
      responsibilities: lines(form.responsibilities),
      benefits: lines(form.benefits),
      // The whole last day counts.
      expiresAt: form.deadline ? new Date(`${form.deadline}T23:59:59`).toISOString() : null
    }).finally(() => setBusy(false));
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card variant="panel" className="space-y-4">
        <Input
          label={t('form.jobTitle')}
          value={form.title}
          maxLength={120}
          required
          onChange={(e) => set({ title: e.target.value })}
          placeholder={t('form.jobTitlePlaceholder')}
        />
        <Textarea
          label={t('form.description')}
          value={form.description}
          maxLength={MAX_DESCRIPTION}
          required
          onChange={(e) => set({ description: e.target.value })}
          placeholder={t('form.descriptionPlaceholder')}
          className="min-h-48"
        />
        <Textarea
          label={t('responsibilities')}
          hint={t('form.onePerLine')}
          value={form.responsibilities}
          onChange={(e) => set({ responsibilities: e.target.value })}
        />
      </Card>

      <Card variant="panel" className="grid gap-4 sm:grid-cols-2">
        <Select label={t('form.type')} value={form.type} onChange={(e) => set({ type: e.target.value as JobType })}>
          {JOB_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`types.${v}`)}
            </option>
          ))}
        </Select>
        <Select
          label={t('level')}
          value={form.experienceLevel}
          onChange={(e) => set({ experienceLevel: e.target.value as ExperienceLevel })}
        >
          {EXPERIENCE_LEVELS.map((v) => (
            <option key={v} value={v}>
              {t(`levels.${v}`)}
            </option>
          ))}
        </Select>
        <Select
          label={t('workplace')}
          value={form.workplace}
          onChange={(e) => set({ workplace: e.target.value as Workplace })}
        >
          <option value="onsite">{t('onsite')}</option>
          <option value="hybrid">{t('hybrid')}</option>
          <option value="remote">{t('remote')}</option>
        </Select>
        <WilayaSelect
          label={t('wilaya')}
          emptyLabel={t('form.noWilaya')}
          value={form.wilaya}
          onChange={(wilaya) => set({ wilaya, address: '' })}
        />
        <Input
          label={t('form.location')}
          placeholder={t('form.locationPlaceholder')}
          value={form.address}
          onChange={(e) => set({ address: e.target.value })}
        />
        <Select label={t('region')} value={form.region} onChange={(e) => set({ region: e.target.value })}>
          <option value="">{t('form.noRegion')}</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {t(`regions.${r}`)}
            </option>
          ))}
        </Select>
      </Card>

      <Card variant="panel" className="grid gap-4 sm:grid-cols-3">
        <Input
          type="number"
          min={0}
          label={t('form.salaryMin')}
          value={form.salaryMin}
          onChange={(e) => set({ salaryMin: e.target.value })}
        />
        <Input
          type="number"
          min={0}
          label={t('form.salaryMax')}
          value={form.salaryMax}
          error={salaryError}
          onChange={(e) => set({ salaryMax: e.target.value })}
        />
        <Input
          type="date"
          lang={locale}
          label={t('form.deadline')}
          min={new Date().toISOString().slice(0, 10)}
          value={form.deadline}
          onChange={(e) => set({ deadline: e.target.value })}
        />
      </Card>

      <Card variant="panel" className="space-y-4">
        <Input
          label={t('skills')}
          placeholder={t('form.skillPlaceholder')}
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          onBlur={addSkill}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            addSkill();
          }}
        />
        {form.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {form.skills.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={t('form.removeSkill', { skill: s })}
                onClick={() => set({ skills: form.skills.filter((x) => x !== s) })}
              >
                <Badge variant="accent">{s} ×</Badge>
              </button>
            ))}
          </div>
        )}
        <Textarea
          label={t('benefits')}
          hint={t('form.onePerLine')}
          value={form.benefits}
          onChange={(e) => set({ benefits: e.target.value })}
        />
      </Card>

      <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={!isReady}>
        {submitLabel}
      </Button>
    </form>
  );
}
