'use client';
import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useAIChat, type AIMessage } from '@/hooks/useAIChat';
import { api } from '@/lib/api';
import { apiErrorCode } from '@/lib/errors';

const MAX_SAVED = 200;

/** One conversation on the server. Saves run one after the other, so the first one creates it. */
interface Slot {
  id?: string;
  saving: Promise<void>;
}
const newSlot = (id?: string): Slot => ({ id, saving: Promise.resolve() });

async function store(slot: Slot, messages: AIMessage[]) {
  const body = {
    messages: messages
      .filter((m) => m.content.trim() && !m.failed)
      .slice(-MAX_SAVED)
      .map(({ role, content, scripted }) => ({ role, content, scripted }))
  };
  if (slot.id) await api.put(`/ai/conversations/${slot.id}`, body);
  else slot.id = (await api.post('/ai/conversations', body)).data.data._id;
}

/** The AI chat, kept on the server after each reply unless the member turned that off. */
export function useSavedChat() {
  const t = useTranslations('ai.history');
  const qc = useQueryClient();
  const chat = useAIChat();
  const { messages, streaming, load } = chat;
  const slot = useRef(newSlot());
  const answering = useRef(false);

  useEffect(() => {
    if (streaming) {
      answering.current = true;
      return;
    }
    if (!answering.current) return;
    answering.current = false;
    const last = messages[messages.length - 1];
    void qc.invalidateQueries({ queryKey: ['ai-usage'] });
    if (!last?.content.trim() || last.failed) return;
    const current = slot.current;
    current.saving = current.saving
      .then(() => store(current, messages))
      .then(() => qc.invalidateQueries({ queryKey: ['ai-conversations'] }))
      .catch((e: unknown) => {
        if (apiErrorCode(e) !== 'NOT_SAVED') toast.error(t('saveFailed'));
      });
  }, [messages, streaming, qc, t]);

  const open = useCallback(
    (id: string, saved: AIMessage[]) => {
      answering.current = false;
      slot.current = newSlot(id);
      load(saved);
    },
    [load]
  );
  const clear = useCallback(() => {
    answering.current = false;
    slot.current = newSlot();
    load([]);
  }, [load]);
  /** The conversation on screen was deleted: writing on starts a new one. */
  const forget = useCallback((id?: string) => {
    if (!id || slot.current.id === id) slot.current = newSlot();
  }, []);

  return { ...chat, open, clear, forget };
}
