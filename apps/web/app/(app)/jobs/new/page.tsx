'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';
import { CreateCompanyInline } from '@/components/jobs/CreateCompanyInline';
import { api } from '@/lib/api';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { JOB_TYPES, EXPERIENCE_LEVELS, REGIONS } from '@/components/jobs/JobFilters';
import type { Company, JobType, ExperienceLevel } from '@work/types';
import { apiErrorMessage } from '@/lib/errors';

export default function NewJobPage() {
  const t = useTranslations('jobs');
  const router = useRouter();
  useAuth({ required: true, roles: ['recruiter', 'company', 'admin'] });

  const queryClient = useQueryClient();
  const companyName = useAuthStore((s) => s.user?.companyName);
  const { data: companies } = useQuery<Company[]>({
    queryKey: ['companies', 'mine'],
    queryFn: async () => (await api.get('/companies/mine')).data.data
  });

  const [companyId, setCompanyId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<JobType>('full-time');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('mid');
  const [remote, setRemote] = useState(false);
  const [location, setLocation] = useState('');
  const [region, setRegion] = useState('');
  const [salaryMin, setSalaryMin] = useState<number | ''>('');
  const [salaryMax, setSalaryMax] = useState<number | ''>('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [busy, setBusy] = useState(false);

  function addSkill(s: string) {
    const v = s.trim();
    if (!v) return;
    if (!skills.includes(v)) setSkills([...skills, v]);
    setSkillInput('');
  }

  async function submit() {
    if (!companyId || !title.trim() || description.length < 20) {
      toast.error(t('form.missingFields'));
      return;
    }
    setBusy(true);
    try {
      const r = await api.post('/jobs', {
        companyId,
        title,
        description,
        type,
        experienceLevel,
        remote,
        location: location || undefined,
        region: region || undefined,
        salaryMin: salaryMin || undefined,
        salaryMax: salaryMax || undefined,
        skills
      });
      toast.success(t('form.posted'));
      queryClient.invalidateQueries({ queryKey: ['agent-brief'] });
      router.push(`/jobs/${r.data.data._id}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('form.postFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="font-display text-3xl tracking-tighter">{t('postJob')}</h1>
        <p className="text-sm text-muted mt-1">{t('form.subtitle')}</p>
      </header>

      {companies?.length === 0 && (
        <CreateCompanyInline
          defaultName={companyName}
          onCreated={(c) => {
            queryClient.setQueryData<Company[]>(['companies', 'mine'], [c]);
            queryClient.invalidateQueries({ queryKey: ['agent-brief'] });
            setCompanyId(c._id);
          }}
        />
      )}

      {companies && companies.length > 0 && (
        <Card variant="panel">
          <p className="text-eyebrow mb-3">{t('form.company')}</p>
          <div className="flex flex-wrap gap-2">
            {companies.map((c) => (
              <button
                key={c._id}
                onClick={() => setCompanyId(c._id)}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-xl border transition',
                  companyId === c._id
                    ? 'border-accent bg-surface-2'
                    : 'border-border bg-surface hover:border-border-strong'
                )}
              >
                <div className="size-6 rounded-md bg-bg-elev grid place-items-center text-xs">{c.name.slice(0, 1)}</div>
                <span className="text-sm">{c.name}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card variant="panel" className="space-y-4">
        <Input
          label={t('form.jobTitle')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('form.jobTitlePlaceholder')}
        />
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('form.descriptionPlaceholder')}
          className="min-h-48"
        />
        <p className="text-2xs text-muted text-right">{description.length} / 20000</p>
      </Card>

      <Card variant="panel" className="grid sm:grid-cols-2 gap-4">
        <div>
          <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('form.type')}</p>
          <div className="flex flex-wrap gap-1.5">
            {JOB_TYPES.map((jt) => (
              <Chip key={jt} active={type === jt} onClick={() => setType(jt)}>
                {t(`types.${jt}`)}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('level')}</p>
          <div className="flex flex-wrap gap-1.5">
            {EXPERIENCE_LEVELS.map((l) => (
              <Chip key={l} active={experienceLevel === l} onClick={() => setExperienceLevel(l)}>
                {t(`levels.${l}`)}
              </Chip>
            ))}
          </div>
        </div>
      </Card>

      <Card variant="panel" className="space-y-4">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-sm font-medium">{t('remote')}</span>
          <input
            type="checkbox"
            checked={remote}
            onChange={(e) => setRemote(e.target.checked)}
            className="accent-[var(--accent)]"
          />
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input
            label={t('form.location')}
            placeholder={t('form.locationPlaceholder')}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <div>
            <p className="text-2xs uppercase tracking-caps text-muted mb-2">{t('region')}</p>
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.map((r) => (
                <Chip key={r} active={region === r} onClick={() => setRegion(region === r ? '' : r)}>
                  {t(`regions.${r}`)}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card variant="panel">
        <p className="text-eyebrow mb-3">{t('form.salaryRange')}</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input
            type="number"
            leading={<span className="text-xs">DA</span>}
            placeholder={t('form.min')}
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value === '' ? '' : Number(e.target.value))}
          />
          <Input
            type="number"
            leading={<span className="text-xs">DA</span>}
            placeholder={t('form.max')}
            value={salaryMax}
            onChange={(e) => setSalaryMax(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>
      </Card>

      <Card variant="panel">
        <p className="text-eyebrow mb-3">{t('skills')}</p>
        <Input
          placeholder={t('form.skillPlaceholder')}
          value={skillInput}
          onChange={(e) => setSkillInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSkill(skillInput);
            }
          }}
        />
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <button key={s} onClick={() => setSkills(skills.filter((x) => x !== s))}>
                <Badge variant="accent">{s} ×</Badge>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Button
        variant="accent"
        size="lg"

        className="w-full"
        loading={busy}
        onClick={submit}
        disabled={!companyId || !title.trim() || description.length < 20}
      >
        {t('form.publish')} <ArrowRight size={16} />
      </Button>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center rounded-pill px-3 py-1 text-xs border capitalize transition',
        active
          ? 'bg-accent/10 border-accent text-accent'
          : 'bg-surface border-border text-fg-soft hover:border-border-strong'
      )}
    >
      {children}
    </button>
  );
}
