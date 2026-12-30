'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { AIPanel } from './AIPanel';
import { useAuthStore } from '@/stores/authStore';

export function FloatingAIButton() {
  const t = useTranslations('ai');
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const user = useAuthStore((s) => s.user);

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

  // These screens keep their own controls in that corner. Phones have the assistant in the dock.
  const covered = /^\/(ai|messages|cv-builder\/|communities\/)/.test(path ?? '');
  if (!user) return null;

  return (
    <>
      {!covered && (
        <button
          onClick={() => setOpen(true)}
          aria-label={t('openAssistant')}
          title={`${t('askAi')} (Ctrl I)`}
          className="no-print fixed bottom-6 end-6 z-40 hidden size-12 place-items-center rounded-full bg-accent text-accent-fg shadow-lg transition hover:brightness-110 active:scale-95 lg:grid"
        >
          <Sparkles size={18} />
        </button>
      )}

      <AIPanel open={open} onOpenChange={setOpen} />
    </>
  );
}
