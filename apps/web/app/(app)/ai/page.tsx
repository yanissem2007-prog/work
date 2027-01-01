'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Sparkles, Send, Square, RotateCcw, Briefcase, FileText, Award, Building2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { useAuthStore } from '@/stores/authStore';
import { useSavedChat } from '@/hooks/useSavedChat';
import { ChatHistory } from '@/components/ai/ChatHistory';
import { ToolResult } from '@/components/ai/ToolResult';
import { cn } from '@/lib/utils';

/** Untrusted URL input: cap it well below the API's 8000-char message limit. */
const MAX_ASK_LENGTH = 2000;

const SUGGESTIONS = [
  { id: 'matchJobs', icon: Briefcase },
  { id: 'rewriteCv', icon: FileText },
  { id: 'mockInterview', icon: Award },
  { id: 'negotiate', icon: Building2 }
] as const;

export default function AIPage() {
  const t = useTranslations('ai');
  const user = useAuthStore((s) => s.user);
  const { messages, streaming, send, stop, clear, open, forget } = useSavedChat();
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Arriving from Mission Control with `?ask=`: pre-fill the question so the
  // agent starts from the user's real context. Never auto-send — they confirm.
  // Read from window (not useSearchParams) to avoid a Suspense boundary.
  useEffect(() => {
    const ask = new URLSearchParams(window.location.search).get('ask');
    if (ask) {
      setInput(ask.slice(0, MAX_ASK_LENGTH));
      taRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [input]);

  useEffect(() => {
    if (!messages.length) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streaming]);

  function submit() {
    const v = input.trim();
    if (!v) return;
    setInput('');
    send(v);
  }

  return (
    <div className="app-canvas !mt-0 !h-[calc(100dvh-17rem)] lg:!h-[calc(100dvh-12rem)] flex flex-col">
      <header className="h-16 px-4 sm:px-6 border-b border-border flex items-center gap-3 backdrop-blur-md bg-bg/70">
        <div className="size-9 rounded-xl bg-accent grid place-items-center">
          <Sparkles size={16} className="text-accent-fg" />
        </div>
        <div className="flex-1">
          <p className="font-display tracking-tighter">WORK AI</p>
          <p className="text-2xs text-muted">{streaming ? t('thinking') : t('subtitle')}</p>
        </div>
        <ChatHistory onOpen={open} onDeleted={forget} />
        {messages.length > 0 && (
          <Button variant="panel" size="sm" onClick={clear}>
            <RotateCcw size={13} /> {t('newChat')}
          </Button>
        )}
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-center">
              <div className="mx-auto size-20 rounded-3xl bg-accent grid place-items-center">
                <Sparkles size={28} className="text-accent-fg" />
              </div>
              <h1 className="mt-6 font-display text-4xl tracking-tightest">
                {t.rich('pageEmptyTitle', {
                  accent: (chunks) => <span className="text-accent">{chunks}</span>
                })}
              </h1>
              <p className="mt-2 text-muted">{t('pageEmptyBody')}</p>
            </motion.div>

            <div className="mt-10 grid sm:grid-cols-2 gap-3">
              {SUGGESTIONS.map((s, i) => (
                <motion.button
                  key={s.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => send(t(`suggestions.${s.id}.prompt`))}
                  className="group panel rounded-2xl p-4 text-start hover:bg-bg-elev/60 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-surface-2 grid place-items-center">
                      <s.icon size={16} className="text-accent" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{t(`suggestions.${s.id}.label`)}</p>
                      <p className="text-xs text-muted truncate">{t(`suggestions.${s.id}.prompt`)}</p>
                    </div>
                    <ArrowRight
                      size={14}
                      className="text-muted group-hover:text-fg group-hover:translate-x-0.5 transition rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    />
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <AnimatePresence>
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}
                >
                  {m.role === 'assistant' ? (
                    <div className="size-9 rounded-xl bg-accent grid place-items-center shrink-0">
                      <Sparkles size={14} className="text-accent-fg" />
                    </div>
                  ) : (
                    <Avatar src={user?.avatar} name={user?.name ?? t('you')} size="sm" />
                  )}
                  <div className={cn('max-w-[80%]', m.role === 'user' && 'items-end')}>
                    {m.content && (
                      <div
                        className={cn(
                          'rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed',
                          m.role === 'user'
                            ? 'bg-accent text-accent-fg rounded-tr-sm'
                            : 'bg-surface-2 text-fg rounded-tl-sm'
                        )}
                      >
                        {m.content}
                        {m.role === 'assistant' && streaming && i === messages.length - 1 && (
                          <span className="ml-1 inline-block w-1.5 h-3.5 align-middle bg-fg/60 animate-pulse rounded" />
                        )}
                      </div>
                    )}
                    {m.scripted && <p className="mt-1.5 text-sm text-muted">{t('scripted')}</p>}
                    {m.tools?.map((tool, ti) => (
                      <ToolResult key={ti} name={tool.name} result={tool.result} />
                    ))}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="border-t border-border p-3 backdrop-blur-md bg-bg/70">
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <div className="flex-1 panel rounded-2xl px-4 py-2.5">
            <textarea
              ref={taRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={t('ask')}
              className="w-full bg-transparent resize-none outline-none text-sm max-h-48"
            />
          </div>
          {streaming ? (
            <button
              onClick={stop}
              className="size-11 grid place-items-center rounded-2xl bg-surface-2 hover:bg-surface text-fg transition"
              aria-label={t('stop')}
            >
              <Square size={16} />
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={!input.trim()}
              className="size-11 grid place-items-center rounded-2xl bg-accent text-accent-fg hover:scale-105 active:scale-95 transition disabled:opacity-40 disabled:hover:scale-100"
              aria-label={t('send')}
            >
              <Send size={16} />
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-2xs text-muted">{t('disclaimer')}</p>
      </div>
    </div>
  );
}
