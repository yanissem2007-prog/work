'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Building2 } from 'lucide-react';
import { useMyCompanies } from '@/hooks/useMyCompanies';

/** The companies this recruiter works for, each leading to its private space. */
export function CompanyLinks() {
  const t = useTranslations('companies.manage');
  const { data = [] } = useMyCompanies();
  if (!data.length) return null;
  return (
    <nav aria-label={t('spaces')} className="flex flex-wrap gap-2">
      {data.map((c) => (
        <Link
          key={c._id}
          href={`/companies/${c.slug}/manage`}
          className="panel flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium hover:border-border-strong"
        >
          <Building2 size={15} className="text-accent" /> {t('spaceOf', { name: c.name })}
        </Link>
      ))}
    </nav>
  );
}
