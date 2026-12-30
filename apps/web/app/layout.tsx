import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { LOCALE_META, LOCALES, DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import { OG_LOCALE } from '@/i18n/seo';
import '@/styles/globals.css';
import { Providers } from '@/providers/Providers';
import { SkipNav } from '@/components/a11y/SkipNav';
import { RouteProgress } from '@/components/effects/RouteProgress';

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-geist', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap', preload: false });
// The site ships in Arabic. A Latin-only face would silently fall back to a
// system font for `ar`, so the identity needs a real Arabic partner.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
  preload: false
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://work.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'WORK — Where careers take shape', template: '%s · WORK' },
  description:
    'Find a job or an internship in Algeria, grow your network, prepare with AI and build your CV, all in one place.',
  applicationName: 'WORK',
  keywords: ['jobs', 'careers', 'recruitment', 'community', 'AI', 'CV builder', 'students', 'recruiters'],
  referrer: 'origin-when-cross-origin',
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: 'website',
    siteName: 'WORK',
    url: SITE,
    title: 'WORK — Where careers take shape',
    description: 'Jobs, network, communities, AI and CV in one place. Built in Algeria, ready for the world.',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'WORK' }],
    alternateLocale: LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => OG_LOCALE[l])
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WORK — Where careers take shape',
    description: 'Jobs, network, communities, AI and CV in one place. Built in Algeria, ready for the world.',
    images: ['/og.png']
  },
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } }
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f6fb' },
    { media: '(prefers-color-scheme: dark)', color: '#080d1d' }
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
      className={`${geist.variable} ${mono.variable} ${plexArabic.variable}`}
    >
      <body className="antialiased font-sans selection:bg-accent/30 selection:text-fg">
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
