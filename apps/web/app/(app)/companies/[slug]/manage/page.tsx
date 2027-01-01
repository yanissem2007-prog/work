'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import { CompanyInsights } from '@/components/recruiting/CompanyInsights';
import { CompanyTeam, type TeamMember } from '@/components/recruiting/CompanyTeam';
import { CompanyVerification } from '@/components/recruiting/CompanyVerification';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { RECRUITING_ROLES } from '@/lib/roles';

/** The private side of a company: figures, team and verification. */
export default function ManageCompanyPage() {
  const t = useTranslations('companies.manage');
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth({ required: true, roles: RECRUITING_ROLES });
  const team = useQuery<TeamMember[]>({
    queryKey: ['company-team', slug],
    enabled: !!user,
    queryFn: async () => (await api.get(`/companies/${slug}/team`)).data.data
  });

  if (team.isError) return <p className="py-20 text-center text-muted">{t('notYours')}</p>;
  if (!team.data)
    return (
      <div className="grid place-items-center py-20">
        <Spinner />
      </div>
    );
  const isOwner = team.data.some((m) => m.owner && m.id === user?.id);

  return (
    <div className="space-y-10">
      <header>
        <Link href={`/companies/${slug}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft size={14} className="rtl:-scale-x-100" /> {t('publicPage')}
        </Link>
        <h1 className="mt-2 font-display text-3xl tracking-tighter">{t('title')}</h1>
      </header>
      <CompanyInsights slug={slug} />
      <CompanyTeam slug={slug} members={team.data} isOwner={isOwner} selfId={user?.id} />
      {isOwner && <CompanyVerification slug={slug} />}
    </div>
  );
}
