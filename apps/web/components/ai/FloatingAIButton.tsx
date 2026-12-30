'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { AIPanel } from './AIPanel';
import { useAuthStore } from '@/stores/authStore';

export function FloatingAIButton() {
  const t = useTranslations('ai');
  const [open, setOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const path = usePathname();

  // Keyboard shortcut: ⌘ + I
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!user) return null;
  // Home and the assistant page have their own entry point, and it would cover the message box.
  const redundant = path === '/home' || path === '/ai' || path === '/messages' || path === '/plate';

  return (
    <>
      {!redundant && (
        <button
          onClick={() => setOpen(true)}
          aria-label={t('openAssistant')}
          className="fixed bottom-6 end-6 z-[80] hidden items-center gap-2 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-fg shadow-lg transition-opacity hover:opacity-90 lg:flex"
        >
          <Sparkles size={16} /> {t('askAi')}
        </button>
      )}

      <AIPanel open={open} onOpenChange={setOpen} />
    </>
  );
}
