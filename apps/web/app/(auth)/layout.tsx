import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Logo } from '@/components/brand/Plate';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('landing.hero');
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-plate p-10 text-plate-ink lg:flex">
        <Link href="/" aria-label="WORK" className="self-start">
          <Logo tone="ink" />
        </Link>
        <p className="max-w-[10ch] font-display text-[length:clamp(3.5rem,6.5vw,6.5rem)] leading-[0.9]">
          {t.rich('title', { line: (chunks) => <span className="block">{chunks}</span> })}
        </p>
        <p className="max-w-[40ch] text-lg">{t('subtitle')}</p>
      </aside>
      <div className="flex min-w-0 flex-col bg-bg-elev">
        <header className="flex items-center justify-between p-6 lg:justify-end">
          <Link href="/" aria-label="WORK" className="lg:hidden">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center px-5 pb-16 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
