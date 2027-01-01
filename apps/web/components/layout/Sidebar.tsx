'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Briefcase,
  MessageSquare,
  Users,
  Sparkles,
  User,
  Settings,
  FileText,
  PlayCircle,
  Bookmark,
  UserPlus,
  Target,
  Trophy,
  Flag,
  Flame,
  Map,
  Compass,
  type LucideIcon
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/brand/Logo';
import { cn, uiLocale } from '@/lib/utils';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

type NavItem = { href: string; key: string; icon: LucideIcon };
type NavSection = { labelKey?: string; items: NavItem[] };

/**
 * Navigation is limited to the core journey: find a role, get ready for it,
 * talk to people. Secondary modules (trending, project ideas, freelance
 * marketplace, events) stay routable but are not promoted here.
 */
const SECTIONS: NavSection[] = [
  {
    items: [
      { href: '/home', key: 'home', icon: Home },
      { href: '/feed', key: 'feed', icon: Sparkles }
    ]
  },
  {
    labelKey: 'sectionCareer',
    items: [
      { href: '/jobs', key: 'jobs', icon: Briefcase },
      { href: '/matches', key: 'matches', icon: Target },
      { href: '/cv-builder', key: 'cvBuilder', icon: FileText },
      { href: '/coach', key: 'coach', icon: Compass },
      { href: '/roadmap', key: 'roadmaps', icon: Map }
    ]
  },
  {
    labelKey: 'sectionNetwork',
    items: [
      { href: '/messages', key: 'messages', icon: MessageSquare },
      { href: '/communities', key: 'communities', icon: Users },
      { href: '/friends', key: 'network', icon: UserPlus }
    ]
  },
  {
    labelKey: 'sectionYou',
    items: [
      { href: '/bookmarks', key: 'bookmarks', icon: Bookmark },
      { href: '/stats', key: 'stats', icon: Trophy },
      { href: '/profile', key: 'profile', icon: User }
    ]
  }
];

const itemClass = (active: boolean) =>
  cn(
    'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors border',
    active
      ? 'border-transparent bg-accent/10 text-accent'
      : 'border-transparent text-muted hover:text-fg hover:bg-surface'
  );

export function Sidebar() {
  const t = useTranslations('nav');
  const path = usePathname();
  const replay = useOnboardingStore((s) => s.reset);
  const authed = useAuthStore((s) => !!s.accessToken);
  const isModerator = useAuthStore((s) => s.user?.role === 'moderator' || s.user?.role === 'admin');

  const me = useQuery<{
    profile: { totalXp: number; streak: { current: number } };
    level: { level: number; progress: number };
  }>({
    queryKey: ['gamification', 'me'],
    enabled: authed,
    queryFn: async () => (await api.get('/gamification/me')).data.data
  });

  const isActive = (href: string) => path === href || path?.startsWith(href + '/');

  return (
    <aside className="no-print hidden lg:flex flex-col w-64 shrink-0 border-e border-border bg-bg-elev sticky top-0 h-screen">
      <div className="p-5 pb-3">
        <Link href="/home" aria-label="WORK" className="mb-5 block px-2">
          <Logo />
        </Link>

        {me.data && (
          <Link
            href="/stats"
            className="block mx-1 rounded-md border border-border bg-surface p-3 hover:border-border-strong transition-colors"
          >
            <div className="flex items-baseline gap-1.5">
              <span className="font-display tracking-tight tabular-nums">
                {t('level', { level: me.data.level.level })}
              </span>
              {me.data.profile.streak.current > 0 && (
                <span className="text-2xs text-warning flex items-center gap-0.5">
                  <Flame size={9} /> {me.data.profile.streak.current}
                </span>
              )}
            </div>
            <div className="mt-1.5 h-1 bg-surface-2 rounded-sm overflow-hidden">
              <div className="h-full bg-accent" style={{ width: `${Math.round(me.data.level.progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {me.data.profile.totalXp.toLocaleString(uiLocale())} XP
            </p>
          </Link>
        )}
      </div>

      <div className="px-5">
        <Link href="/ai" className={itemClass(isActive('/ai'))}>
          <Sparkles size={17} className="shrink-0 text-accent" />
          <span className="font-medium">{t('ai')}</span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
        {SECTIONS.map((section, si) => (
          <div key={si} className="flex flex-col gap-0.5">
            {section.labelKey && (
              <p className="px-3 pt-1 pb-1 text-xs text-muted-2 select-none">{t(section.labelKey)}</p>
            )}
            {section.items.map(({ href, key, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={itemClass(active)}>
                  <Icon size={17} className="shrink-0" />
                  <span className="font-medium truncate">{t(key)}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-5 pt-3 border-t border-border flex flex-col gap-0.5">
        {isModerator && (
          <Link href="/moderation" className={itemClass(isActive('/moderation'))}>
            <Flag size={17} /> {t('moderation')}
          </Link>
        )}
        <button onClick={replay} className={cn(itemClass(false), 'text-start')}>
          <PlayCircle size={17} /> {t('replayTour')}
        </button>
        <Link href="/settings" className={itemClass(isActive('/settings'))}>
          <Settings size={17} /> {t('settings')}
        </Link>
      </div>
    </aside>
  );
}
