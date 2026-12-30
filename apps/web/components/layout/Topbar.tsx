'use client';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LogoMark } from '@/components/brand/Logo';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { Avatar } from '@/components/ui/Avatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { NotificationsDropdown } from './NotificationsDropdown';
import { useSearchStore } from '@/stores/searchStore';
import { useAuthStore } from '@/stores/authStore';

/**
 * Sticky utility bar at the top of the app column. On desktop it complements
 * the sidebar with search / notifications / theme / profile. On mobile (where
 * the sidebar is hidden) it is the ONLY way to reach those — closing a real gap.
 */
export function Topbar() {
  const t = useTranslations('shell');
  const openSearch = useSearchStore((s) => s.toggle);
  const user = useAuthStore((s) => s.user);

  return (
    <header className="no-print sticky top-0 z-30 -mt-6 -mx-4 sm:-mx-8 mb-6 h-16 px-4 sm:px-8 flex items-center gap-2 bg-bg/90 backdrop-blur-md border-b border-border">
      <Link href="/home" aria-label={t('homeLink')} className="lg:hidden me-1 inline-flex items-center">
        <LogoMark />
      </Link>

      <button
        onClick={openSearch}
        aria-label={t('openSearch')}
        className="group min-w-0 flex-1 max-w-md inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-border bg-bg-elev text-muted text-start hover:text-fg hover:border-border-strong transition-colors"
      >
        <Search size={15} className="shrink-0" />
        <span className="text-sm truncate">{t('searchPlaceholder')}</span>
        <kbd className="ms-auto hidden sm:inline-flex items-center text-[10px] font-mono text-muted-2 border border-border rounded px-1.5 py-0.5">
          ⌘K
        </kbd>
      </button>

      <div className="ms-auto flex items-center gap-1">
        <LanguageSwitcher className="hidden sm:inline-flex" />
        <ThemeToggle />
        <NotificationsDropdown />
        <Link href="/profile" aria-label={t('yourProfile')} className="ms-1 inline-flex">
          <Avatar src={user?.avatar} name={user?.name ?? t('you')} size="sm" ring />
        </Link>
      </div>
    </header>
  );
}
