'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Home, Briefcase, MessageSquare, Sparkles, User } from 'lucide-react';
import { cn } from '@/lib/utils';

const DOCK = [
  { href: '/home', labelKey: 'nav.home', icon: Home },
  { href: '/jobs', labelKey: 'nav.jobs', icon: Briefcase },
  { href: '/ai', labelKey: 'shell.ai', icon: Sparkles, hero: true },
  { href: '/messages', labelKey: 'ui.mobileDock.chat', icon: MessageSquare },
  { href: '/profile', labelKey: 'ui.mobileDock.me', icon: User }
];

export function MobileDock() {
  const t = useTranslations();
  const path = usePathname();
  return (
    <nav className="lg:hidden fixed bottom-3 inset-x-3 z-[50] panel rounded-2xl px-2 py-1.5 flex items-center justify-around">
      {DOCK.map(({ href, labelKey, icon: Icon, hero }) => {
        const active = path?.startsWith(href);
        if (hero) {
          return (
            <Link
              key={href}
              href={href}
              aria-label={t(labelKey)}
              className="relative -mt-7 size-14 rounded-2xl bg-plate grid place-items-center text-plate-ink border-2 border-plate-ink"
            >
              <Icon size={22} />
            </Link>
          );
        }
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'relative flex flex-col items-center justify-center gap-0.5 px-3 py-2 text-2xs rounded-xl transition',
              active ? 'text-fg' : 'text-muted'
            )}
          >
            {active && (
              <motion.span
                layoutId="dock-active"
                className="absolute inset-0 rounded-xl bg-surface-2"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <Icon size={18} className="relative z-10" />
            <span className="relative z-10">{t(labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
