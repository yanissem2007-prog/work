import { CheckCircle2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface Props {
  company?: { verified?: boolean; demo?: boolean } | null;
  size?: number;
}

/** Beside a company's name: checked by a moderator, or invented for the demonstration. */
export function CompanyMark({ company, size = 13 }: Props) {
  const t = useTranslations('jobs');
  if (company?.demo) {
    return (
      <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-normal tracking-normal text-muted">
        {t('demo')}
      </span>
    );
  }
  if (!company?.verified) return null;
  return <CheckCircle2 size={size} role="img" aria-label={t('verified')} className="shrink-0 text-accent" />;
}
