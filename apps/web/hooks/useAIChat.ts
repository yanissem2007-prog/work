'use client';
import { useCallback, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { API_URL } from '@/lib/apiUrl';
import { useAuthStore } from '@/stores/authStore';

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
  tools?: ToolEvent[];
  /** Written by the site's fixed replies, not by a language model. */
  scripted?: boolean;
  /** An error shown in place of a reply: not part of the conversation. */
  failed?: boolean;
}

export interface ToolEvent {
  name: string;
  result: unknown;
}

type StreamEvent =
  | { type: 'delta'; value: string }
  | { type: 'tool'; name: string; result: unknown }
  | { type: 'source'; value: string }
  | { type: 'done' };

/** What the API reads at most (see ChatDto): older messages are left out. */
const MAX_SENT = 40;
const MAX_LENGTH = 8000;

interface ChatOptions {
  onDone?: () => void;
}

export function useAIChat(options: ChatOptions = {}) {
  const locale = useLocale();
  const t = useTranslations('ai');
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (prompt: string) => {
      const text = prompt.trim();
      if (!text || streaming) return;

      const next: AIMessage[] = [...messages, { role: 'user', content: text }, { role: 'assistant', content: '' }];
      setMessages(next);
      setStreaming(true);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch(`${API_URL}/ai/chat`, {
          method: 'POST',
          signal: ctrl.signal,
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Locale': locale,
            Authorization: `Bearer ${useAuthStore.getState().accessToken}`
          },
          body: JSON.stringify({
            messages: next
              .slice(0, -1)
              .filter((m) => m.content.trim() && !m.failed)
              .slice(-MAX_SENT)
              .map(({ role, content }) => ({ role, content: content.slice(0, MAX_LENGTH) }))
          })
        });

        if (res.status === 429) {
          const code = (await res.json().catch(() => null))?.error?.code;
          throw new Error(code === 'AI_DAILY_LIMIT' ? 'dailyLimit' : 'tooMany');
        }
        if (!res.ok || !res.body) throw new Error('streamError');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            if (!frame.startsWith('data: ')) continue;
            let evt: StreamEvent;
            try {
              evt = JSON.parse(frame.slice(6)) as StreamEvent;
            } catch {
              continue;
            }
            if (evt.type === 'delta') {
              const delta = evt.value;
              setMessages((prev) => {
                const arr = [...prev];
                const last = arr[arr.length - 1];
                arr[arr.length - 1] = { ...last, content: last.content + delta };
                return arr;
              });
            } else if (evt.type === 'tool') {
              const tool: ToolEvent = { name: evt.name, result: evt.result };
              setMessages((prev) => {
                const arr = [...prev];
                const last = arr[arr.length - 1];
                arr[arr.length - 1] = {
                  ...last,
                  tools: [...(last.tools ?? []), tool]
                };
                return arr;
              });
            } else if (evt.type === 'source') {
              const scripted = evt.value === 'builtin';
              setMessages((prev) => [...prev.slice(0, -1), { ...prev[prev.length - 1], scripted }]);
            } else if (evt.type === 'done') {
              setStreaming(false);
              options.onDone?.();
            }
          }
        }
      } catch (e) {
        if ((e as { name?: unknown }).name !== 'AbortError') {
          const reason = (e as Error).message;
          const key = reason === 'dailyLimit' || reason === 'tooMany' ? reason : 'streamError';
          setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: t(key), failed: true }]);
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, streaming, options, locale, t]
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const load = useCallback((saved: AIMessage[]) => {
    abortRef.current?.abort();
    setMessages(saved);
  }, []);
  const clear = useCallback(() => load([]), [load]);

  return { messages, streaming, send, stop, clear, load };
}
