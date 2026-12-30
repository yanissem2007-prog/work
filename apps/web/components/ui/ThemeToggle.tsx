'use client';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from './Button';

export function ThemeToggle() {
  const t = useTranslations('ui');
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      size="icon"
      variant="panel"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      aria-label={t('toggleTheme')}
    >
      {/* Both icons ship in the HTML: the server cannot know which theme is stored. */}
      <Moon size={18} className="dark:hidden" />
      <Sun size={18} className="hidden dark:block" />
    </Button>
  );
}
