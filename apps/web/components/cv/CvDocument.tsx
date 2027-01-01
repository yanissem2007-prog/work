'use client';
import { useQuery } from '@tanstack/react-query';
import { NextIntlClientProvider, useLocale } from 'next-intl';
import type { Cv } from '@work/types';
import { TEMPLATES_MAP } from './templates';

/** A CV laid out in its own language and direction, whatever the site's are. */
export function CvDocument({ cv }: { cv: Cv }) {
  const siteLocale = useLocale();
  const language = cv.language ?? siteLocale;
  const isForeign = language !== siteLocale;
  const { data: messages } = useQuery({
    queryKey: ['messages', language],
    enabled: isForeign,
    staleTime: Infinity,
    queryFn: async () => (await import(`@/messages/${language}.json`)).default
  });
  const Template = TEMPLATES_MAP[cv.template];
  const page = (
    <div lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="cv-doc text-start">
      <Template cv={cv} />
    </div>
  );
  if (!isForeign || !messages) return page;
  return (
    <NextIntlClientProvider locale={language} messages={messages}>
      {page}
    </NextIntlClientProvider>
  );
}
