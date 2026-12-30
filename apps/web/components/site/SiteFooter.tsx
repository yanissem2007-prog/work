import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/brand/Logo';
import { FOOTER_LINKS } from '@/components/landing/landing.data';

const COLUMNS = ['product', 'audience', 'company', 'legal'] as const;

export function SiteFooter() {
  const t = useTranslations('site');
  return (
    <footer className="border-t border-border bg-bg-elev">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_2fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-[34ch] text-muted">{t('tagline')}</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {COLUMNS.map((column) => (
            <nav key={column} aria-label={t(`columns.${column}`)}>
              <p className="text-sm font-medium">{t(`columns.${column}`)}</p>
              <ul className="mt-3 space-y-2.5">
                {FOOTER_LINKS[column].map((l) => (
                  <li key={l.id}>
                    <Link href={l.href} className="text-sm text-muted transition-colors hover:text-fg">
                      {t(`links.${l.id}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <p className="mx-auto max-w-[1240px] px-5 pb-8 text-sm text-muted sm:px-8">
        © {new Date().getFullYear()} WORK · {t('madeIn')}
      </p>
    </footer>
  );
}
