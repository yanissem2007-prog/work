'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const TOOLS = [
  { id: 'chat', href: '/ai' },
  { id: 'cv', href: '/ai/cv-review' },
  { id: 'letter', href: '/ai/cover-letter' },
  { id: 'interview', href: '/ai/interview' },
  { id: 'roadmap', href: '/roadmap' }
] as const;

export function StudioNav() {
  const t = useTranslations('studio.nav');
  const pathname = usePathname();
  return (
    <nav aria-label={t('label')} className="-mx-4 mb-6 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-6">
        {TOOLS.map(({ id, href }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className={cn(
                'block whitespace-nowrap border-b-2 pb-3 text-sm transition-colors',
                pathname === href ? 'border-accent font-medium' : 'border-transparent text-muted hover:text-fg'
              )}
            >
              {t(id)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
