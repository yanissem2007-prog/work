'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Building2 } from 'lucide-react';
import type { Company } from '@work/types';
import { api } from '@/lib/api';
import { slugify } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const SLUG_RETRY_PREFIX = 35;
/** Server rule: company slugs are 2–40 chars. */
const MIN_SLUG = 2;
const randomSuffix = () => Math.random().toString(36).slice(2, 6);

async function postCompany(name: string, slug: string): Promise<Company> {
  return (await api.post('/companies', { name, slug })).data.data;
}

interface Props {
  /** Prefill — recruiters already typed their company name at signup. */
  defaultName?: string;
  onCreated: (company: Company) => void;
}

/**
 * Recruiters sign up with a company *name* but no Company record, and a job
 * cannot be posted without one. This creates it in place so the very first
 * job post is not a dead end.
 */
export function CreateCompanyInline({ defaultName = '', onCreated }: Props) {
  const t = useTranslations('agent.missions.linkCompany');
  const tCommon = useTranslations('common');
  const tErrors = useTranslations('errors');
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const isValid = name.trim().length >= 2;

  async function create() {
    if (!isValid) return;
    setBusy(true);
    const trimmed = name.trim();
    // Arabic names slugify to "", and "A+" to "a" — both below the server's
    // 2-char minimum, so fall back to a neutral slug.
    const slug = slugify(trimmed);
    const base = slug.length >= MIN_SLUG ? slug : `company-${randomSuffix()}`;
    try {
      const company = await postCompany(trimmed, base).catch((e) => {
        // Slug taken: retry once with a short suffix instead of asking the user.
        if (e?.response?.status === 409)
          return postCompany(trimmed, `${base.slice(0, SLUG_RETRY_PREFIX)}-${randomSuffix()}`);
        throw e;
      });
      onCreated(company);
    } catch {
      toast.error(tErrors('generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card variant="panel">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <Building2 size={16} />
        </span>
        <div>
          <p className="text-sm font-medium">{t('title')}</p>
          <p className="text-xs text-muted">{t('why')}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            aria-label={t('title')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Atelier Numidia"
            maxLength={80}
          />
        </div>
        <Button onClick={create} loading={busy} disabled={!isValid}>
          {tCommon('create')}
        </Button>
      </div>
    </Card>
  );
}
