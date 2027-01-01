'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { Check, Globe, Loader2 } from 'lucide-react';
import { LOCALES, LOCALE_COOKIE, LOCALE_META } from '@/i18n/config';
import { cn } from '@/lib/utils';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The server reads this cookie to choose the language (see i18n/request.ts). */
function rememberLocale(locale: string) {
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax${secure}`;
}

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations('settings');
  const router = useRouter();
  const current = useLocale();
  const [pending, startTransition] = useTransition();

  function choose(locale: string) {
    if (locale === current) return;
    rememberLocale(locale);
    startTransition(() => router.refresh());
  }

  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <button
          className={cn(
            'inline-flex size-9 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-fg',
            className
          )}
          aria-label={t('changeLanguage')}
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
        </button>
      </Dropdown.Trigger>

      <Dropdown.Portal>
        <Dropdown.Content
          align="end"
          sideOffset={8}
          className="panel z-[120] min-w-[200px] rounded-2xl border border-border p-1 shadow-xl"
        >
          <Dropdown.RadioGroup value={current} onValueChange={choose}>
            {LOCALES.map((locale) => (
              <Dropdown.RadioItem
                key={locale}
                value={locale}
                lang={locale}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-fg-soft outline-none transition data-[highlighted]:bg-surface-2 data-[state=checked]:text-fg"
              >
                <span className="flex-1">{LOCALE_META[locale].label}</span>
                <Dropdown.ItemIndicator className="grid size-5 place-items-center rounded-full bg-accent text-accent-fg">
                  <Check size={12} />
                </Dropdown.ItemIndicator>
              </Dropdown.RadioItem>
            ))}
          </Dropdown.RadioGroup>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
