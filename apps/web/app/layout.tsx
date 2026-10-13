import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono, Archivo, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { LOCALE_META, LOCALES, DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import { OG_LOCALE } from '@/i18n/seo';
import '@/styles/globals.css';
import { Providers } from '@/providers/Providers';
import { SkipNav } from '@/components/a11y/SkipNav';
import { RouteProgress } from '@/components/effects/RouteProgress';

// Text face: IBM Plex Sans — technical and legible, pairs with the Arabic cut below.
const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
  preload: true
});
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });
// Display face: Archivo, a dense grotesque with the form-header energy of the
// "Registre" identity.
const archivo = Archivo({ subsets: ['latin'], variable: '--font-registre', display: 'swap' });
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
  title: { default: 'WORK — Where careers take shape', template: '%s · WORK' },
  description:
    'The professional network reimagined. Jobs, communities, social feed, AI assistant and CV builder — built for the next generation.',
  applicationName: 'WORK',
  keywords: ['jobs', 'careers', 'recruitment', 'community', 'AI', 'CV builder', 'students', 'recruiters'],
  referrer: 'origin-when-cross-origin',
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: 'website',
    siteName: 'WORK',
    url: SITE,
    title: 'WORK — Where careers take shape',
    description: 'Jobs, communities, AI, and CV — the new professional network.',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'WORK' }],
    alternateLocale: LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => OG_LOCALE[l])
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WORK — Where careers take shape',
    description: 'Jobs, communities, AI, and CV — the new professional network.',
    images: ['/og.png']
  },
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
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
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' }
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
      className={`${plexSans.variable} ${mono.variable} ${archivo.variable} ${plexArabic.variable}`}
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
