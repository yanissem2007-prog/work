'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { MAIN_LINKS } from '@/components/landing/landing.data';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';

/** Header of the public pages. */
export function SiteHeader() {
  const t = useTranslations('site');
  const path = usePathname();
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const [open, setOpen] = useState(false);

  const links = MAIN_LINKS.map((l) => ({ ...l, label: t(`links.${l.id}`), active: path?.startsWith(l.href) }));

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-5 sm:px-8">
        <Link href="/" aria-label="WORK" className="me-4">
          <Logo />
        </Link>
        <nav aria-label={t('mainNav')} className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.id}
              href={l.href}
              aria-current={l.active ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-2 text-sm transition-colors hover:text-fg',
                l.active ? 'font-medium text-fg' : 'text-muted'
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          {signedIn ? (
            <Button asChild size="sm" className="ms-2">
              <Link href="/home">{t('openApp')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
                <Link href="/login">{t('signIn')}</Link>
              </Button>
              <Button asChild size="sm" className="ms-1">
                <Link href="/register">{t('getStarted')}</Link>
              </Button>
            </>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="lg:hidden"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={t('menu')}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </Button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label={t('mainNav')} className="border-t border-border bg-bg px-5 py-3 lg:hidden">
          {links.map((l) => (
            <Link key={l.id} href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-2 py-3">
              {l.label}
            </Link>
          ))}
          {!signedIn && (
            <Link href="/login" className="block rounded-md px-2 py-3 font-medium sm:hidden">
              {t('signIn')}
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
