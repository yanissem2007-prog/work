'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile } from '@work/types';
import { wilayaName } from '@work/types/wilayas';
import { WilayaSelect } from '@/components/jobs/WilayaSelect';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';

const MAX_WILAYAS = 5;
type Preferences = NonNullable<Profile['preferences']>;

/** What the member looks for. Feeds the match score and stays private. */
export function WorkPreferences({ saved }: { saved?: Preferences }) {
  const t = useTranslations('settings.preferences');
  const ts = useTranslations('settings');
  const locale = useLocale();
  const qc = useQueryClient();
  const [remote, setRemote] = useState(saved?.remote ?? false);
  const [wilayas, setWilayas] = useState(saved?.wilayas ?? []);
  const [salary, setSalary] = useState(String(saved?.salaryMin ?? ''));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const preferences: Preferences = { remote, wilayas, salaryMin: salary ? Math.round(Number(salary)) : null };
      await api.patch('/users/me/profile', { preferences });
      for (const queryKey of [['match'], ['matches'], ['settings-profile']]) void qc.invalidateQueries({ queryKey });
      toast.success(ts('profile.saved'));
    } catch (e) {
      toast.error(apiErrorMessage(e, ts('couldNotSave')));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card variant="panel" className="mb-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{t('title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('hint')}</p>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5 accent-[var(--accent)]"
          checked={remote}
          onChange={(e) => setRemote(e.target.checked)}
        />
        {t('remote')}
      </label>
      <div>
        <WilayaSelect
          label={t('wilayas')}
          value=""
          emptyLabel={t('addWilaya')}
          disabled={wilayas.length >= MAX_WILAYAS}
          onChange={(code) => code && !wilayas.includes(code) && setWilayas([...wilayas, code])}
        />
        {wilayas.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {wilayas.map((code) => {
              const name = wilayaName(code, locale);
              return (
                <li key={code}>
                  <Button
                    size="sm"
                    variant="panel"
                    aria-label={t('removeWilaya', { name })}
                    onClick={() => setWilayas(wilayas.filter((w) => w !== code))}
                  >
                    {name} <X size={13} />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Input
        label={t('salary')}
        type="number"
        min={0}
        step={1000}
        value={salary}
        hint={t('salaryHint')}
        onChange={(e) => setSalary(e.target.value)}
      />
      <Button variant="accent" loading={saving} onClick={save}>
        {t('save')}
      </Button>
    </Card>
  );
}
