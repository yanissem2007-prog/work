'use client';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { BellPlus, BellRing, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { wilayaName } from '@work/types/wilayas';
import { Button } from '@/components/ui/Button';
import { useJobAlerts } from '@/hooks/useJobAlerts';
import { apiErrorCode } from '@/lib/errors';

const sameQuery = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

/** Saves the current search: the member is told when a new job fits it. */
export function AlertButton({ query }: { query: Record<string, string> }) {
  const t = useTranslations('jobs.alerts');
  const te = useTranslations('errors');
  const { alerts, create, remove } = useJobAlerts();
  if (!Object.keys(query).length) return null;

  const existing = alerts.find((a) => sameQuery(a.query, query));
  const onError = (e: unknown) => {
    toast.error(apiErrorCode(e) === 'ALERT_LIMIT' ? t('limit') : te('generic'));
  };
  function toggle() {
    if (existing) remove.mutate(existing._id, { onSuccess: () => toast.success(t('removed')), onError });
    else create.mutate(query, { onSuccess: () => toast.success(t('created')), onError });
  }

  const Icon = existing ? BellRing : BellPlus;
  return (
    <Button
      variant="panel"
      size="sm"
      aria-pressed={!!existing}
      loading={create.isPending || remove.isPending}
      onClick={toggle}
    >
      <Icon size={14} className={existing ? 'text-accent' : undefined} /> {t(existing ? 'on' : 'create')}
    </Button>
  );
}

/** Reads a saved search back in words: "react, Alger, Télétravail". */
function useAlertLabel() {
  const t = useTranslations('jobs');
  const locale = useLocale();
  const each = (value: string | undefined, label: (item: string) => string) => value?.split(',').map(label) ?? [];
  return (q: Record<string, string>) =>
    [
      ...each(q.q && q.q.replaceAll(',', ' '), (v) => v),
      ...each(q.skills, (v) => v),
      ...each(q.type, (v) => t(`types.${v}`)),
      ...each(q.experience, (v) => t(`levels.${v}`)),
      ...each(q.wilaya, (v) => wilayaName(v, locale)),
      ...each(q.region, (v) => t(`regions.${v}`)),
      q.remote && t('remote'),
      q.hybrid && t('hybrid'),
      q.salaryMin && `${t('salaryMin')} ${new Intl.NumberFormat(locale).format(Number(q.salaryMin))} DZD`
    ]
      .filter(Boolean)
      .join(' · ');
}

export function AlertList() {
  const t = useTranslations('jobs.alerts');
  const te = useTranslations('errors');
  const label = useAlertLabel();
  const { alerts, isLoaded, remove } = useJobAlerts();

  return (
    <section aria-labelledby="alerts-heading">
      <h2 id="alerts-heading" className="text-xl font-semibold tracking-tighter">
        {t('title')}
      </h2>
      {alerts.length === 0 ? (
        isLoaded && <p className="mt-1 text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul className="panel mt-3 divide-y divide-border rounded-2xl">
          {alerts.map((alert) => (
            <li key={alert._id} className="flex items-center gap-3 px-4 py-2">
              <Link
                href={`/jobs?${new URLSearchParams(alert.query)}`}
                className="min-w-0 flex-1 py-2 text-sm font-medium hover:underline"
              >
                {label(alert.query)}
              </Link>
              <Button
                size="sm"
                variant="ghost"
                aria-label={t('delete', { name: label(alert.query) })}
                onClick={() => remove.mutate(alert._id, { onError: () => toast.error(te('generic')) })}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
