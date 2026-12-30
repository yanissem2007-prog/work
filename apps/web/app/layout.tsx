import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { LOCALE_META, LOCALES, DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import { OG_LOCALE } from '@/i18n/seo';
import '@/styles/globals.css';
import { Providers } from '@/providers/Providers';
import { SkipNav } from '@/components/a11y/SkipNav';
import { RouteProgress } from '@/components/effects/RouteProgress';

const text = Barlow({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-text',
  display: 'swap'
});
// Display face, for headings, plates and figures.
const sign = Barlow_Condensed({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700'],
  variable: '--font-sign',
  display: 'swap'
});
// The site ships in Arabic. A Latin-only face would silently fall back to a
// system font for `ar`, so the identity needs a real Arabic partner.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap'
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://work.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'WORK · Jobs in Algeria, wilaya by wilaya', template: '%s · WORK' },
  description:
    'Jobs by wilaya, a CV builder and a plan to land the role. Free for candidates in Algeria, in five languages.',
  applicationName: 'WORK',
  keywords: ['jobs', 'careers', 'recruitment', 'community', 'AI', 'CV builder', 'students', 'recruiters'],
  referrer: 'origin-when-cross-origin',
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: 'website',
    siteName: 'WORK',
    url: SITE,
    title: 'WORK · Jobs in Algeria, wilaya by wilaya',
    description: 'Jobs by wilaya, a CV builder and a plan to land the role.',
    alternateLocale: LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => OG_LOCALE[l])
  },
  twitter: {
    card: 'summary',
    title: 'WORK · Jobs in Algeria, wilaya by wilaya',
    description: 'Jobs by wilaya, a CV builder and a plan to land the role.'
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
  alternates: {
    canonical: SITE,
    languages: Object.fromEntries([
      ...LOCALES.map((l) => [l, l === DEFAULT_LOCALE ? SITE : `${SITE}/${l}`]),
      ['x-default', SITE]
    ])
  }
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffcb05' },
    { media: '(prefers-color-scheme: dark)', color: '#111215' }
  ],
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'dark light'
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await getLocale()) as Locale;
  const messages = await getMessages();
  const dir = LOCALE_META[locale]?.dir ?? 'ltr';

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`${text.variable} ${sign.variable} ${plexArabic.variable}`}
    >
      <body className="antialiased font-sans">
        <SkipNav />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            <RouteProgress />
            <div id="main">{children}</div>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
