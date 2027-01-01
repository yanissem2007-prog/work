'use client';
import { useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { api } from '@/lib/api';

const COLUMNS = ['requests', 'members', 'tokensIn', 'tokensOut'] as const;
type Day = { day: string } & Record<(typeof COLUMNS)[number], number>;

/** What the AI tools cost the site, day by day. Tokens are what the provider bills. */
export function AiUsage() {
  const t = useTranslations('moderation.ai');
  const format = useFormatter();
  const { data: days = [] } = useQuery<Day[]>({
    queryKey: ['ai-usage-summary'],
    queryFn: async () => (await api.get('/ai/usage/summary')).data.data
  });
  return (
    <section aria-labelledby="ai-usage-heading" className="space-y-3">
      <h2 id="ai-usage-heading" className="text-xl font-semibold tracking-tighter">
        {t('title')}
      </h2>
      <p className="max-w-prose text-sm text-muted">{t('hint')}</p>
      {days.length === 0 ? (
        <p className="panel rounded-2xl p-10 text-center text-muted">{t('empty')}</p>
      ) : (
        <div className="panel overflow-x-auto rounded-2xl p-5">
          <table className="w-full text-start tabular-nums">
            <thead className="text-sm text-muted">
              <tr>
                <th className="pb-2 text-start font-normal">{t('day')}</th>
                {COLUMNS.map((c) => (
                  <th key={c} className="pb-2 ps-4 text-end font-normal">
                    {t(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {days.map((d) => (
                <tr key={d.day}>
                  <th scope="row" className="whitespace-nowrap py-2 text-start font-normal">
                    {format.dateTime(new Date(d.day), { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                  </th>
                  {COLUMNS.map((c) => (
                    <td key={c} className="ps-4 text-end">
                      {format.number(d[c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
