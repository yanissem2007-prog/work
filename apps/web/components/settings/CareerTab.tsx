'use client';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile } from '@work/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { LISTS, fromProfile, toProfile, type CareerForm, type ListKey, type Row } from '@/lib/careerForm';
import { WorkPreferences } from '@/components/settings/WorkPreferences';
import { useAuthStore } from '@/stores/authStore';

/** Everything on the public profile beyond name and bio, edited as repeatable rows. */
export function CareerTab() {
  const t = useTranslations('settings.career');
  const ts = useTranslations('settings');
  const qc = useQueryClient();
  const handle = useAuthStore((s) => s.user?.handle);
  const [form, setForm] = useState<CareerForm | null>(null);
  const [saving, setSaving] = useState(false);

  const { data } = useQuery<{ profile?: Profile }>({
    queryKey: ['settings-profile', handle],
    enabled: !!handle,
    queryFn: async () => (await api.get(`/users/${handle}`)).data.data
  });
  useEffect(() => {
    if (data) setForm((f) => f ?? fromProfile(data.profile));
  }, [data]);

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      await api.patch('/users/me/profile', toProfile(form));
      void qc.invalidateQueries({ queryKey: ['profile', handle] });
      void qc.invalidateQueries({ queryKey: ['settings-profile', handle] });
      toast.success(ts('profile.saved'));
    } catch (e) {
      toast.error(apiErrorMessage(e, ts('couldNotSave')));
    } finally {
      setSaving(false);
    }
  }

  if (!form) return <Skeleton className="h-96 w-full" />;
  const setRows = (key: ListKey, rows: Row[]) => setForm({ ...form, [key]: rows });

  return (
    <>
      <WorkPreferences saved={data?.profile?.preferences} />
      <Card variant="panel" className="space-y-10">
        {(Object.keys(LISTS) as ListKey[]).map((key) => (
          <RowList key={key} name={key} rows={form[key]} onChange={(rows) => setRows(key, rows)} />
        ))}
        <Select
          label={t('visibility')}
          value={form.visibility}
          onChange={(e) => setForm({ ...form, visibility: e.target.value as CareerForm['visibility'] })}
        >
          <option value="public">{t('visibilityPublic')}</option>
          <option value="members">{t('visibilityMembers')}</option>
        </Select>
        <Button variant="accent" loading={saving} onClick={save}>
          {ts('profile.saveChanges')}
        </Button>
      </Card>
    </>
  );
}

function RowList({ name, rows, onChange }: { name: ListKey; rows: Row[]; onChange: (rows: Row[]) => void }) {
  const t = useTranslations('settings.career');
  const { fields } = LISTS[name];
  const patch = (i: number, value: Row) => onChange(rows.map((r, j) => (j === i ? { ...r, ...value } : r)));

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{t(`lists.${name}`)}</h2>
        <Button size="sm" variant="panel" onClick={() => onChange([...rows, { ...LISTS[name].empty }])}>
          <Plus size={14} /> {t('add')}
        </Button>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
          {fields.map((field) => (
            <Field key={field.key} field={field} row={row} onChange={(value) => patch(i, { [field.key]: value })} />
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="justify-self-start text-danger"
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            <Trash2 size={14} /> {t('remove')}
          </Button>
        </div>
      ))}
    </section>
  );
}

interface FieldProps {
  field: (typeof LISTS)[ListKey]['fields'][number];
  row: Row;
  onChange: (value: string) => void;
}

function Field({ field, row, onChange }: FieldProps) {
  const t = useTranslations('settings.career.fields');
  const tp = useTranslations('profile');
  const shared = { label: t(field.key), value: row[field.key] ?? '' };
  if (field.type === 'textarea') {
    return (
      <div className="sm:col-span-2">
        <Textarea {...shared} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  }
  if (field.type === 'level') {
    return (
      <Select {...shared} onChange={(e) => onChange(e.target.value)}>
        {(['basic', 'intermediate', 'fluent', 'native'] as const).map((l) => (
          <option key={l} value={l}>
            {tp(`levels.${l}`)}
          </option>
        ))}
      </Select>
    );
  }
  return (
    <Input
      {...shared}
      type={field.type}
      hint={field.key === 'end' ? t('endHint') : undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
