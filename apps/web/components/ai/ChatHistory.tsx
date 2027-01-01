'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { History, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AIMessage } from '@/hooks/useAIChat';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/utils';

interface Conversation {
  _id: string;
  title: string;
  updatedAt: string;
}

interface Props {
  onOpen: (id: string, messages: AIMessage[]) => void;
  onDeleted: (id: string) => void;
}

/** The member's earlier conversations, to read again, go on with, or delete. */
export function ChatHistory({ onOpen, onDeleted }: Props) {
  const t = useTranslations('ai.history');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: list = [], isSuccess } = useQuery<Conversation[]>({
    queryKey: ['ai-conversations'],
    enabled: open,
    queryFn: async () => (await api.get('/ai/conversations')).data.data
  });
  const read = useMutation({
    mutationFn: async (id: string) => (await api.get(`/ai/conversations/${id}`)).data.data.messages as AIMessage[],
    onSuccess: (messages, id) => {
      onOpen(id, messages);
      setOpen(false);
    },
    onError: () => toast.error(tc('actionFailed'))
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/ai/conversations/${id}`),
    onSuccess: (_res, id) => {
      onDeleted(id);
      void qc.invalidateQueries({ queryKey: ['ai-conversations'] });
    },
    onError: () => toast.error(tc('actionFailed'))
  });

  return (
    <>
      <Button variant="panel" size="sm" onClick={() => setOpen(true)}>
        <History size={13} /> {t('title')}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={t('title')} description={t('hint')}>
        {isSuccess && list.length === 0 && <p className="py-6 text-center text-muted">{t('empty')}</p>}
        <ul className="divide-y divide-border">
          {list.map((c) => (
            <li key={c._id} className="flex items-center gap-2">
              <button
                disabled={read.isPending}
                onClick={() => read.mutate(c._id)}
                className="min-w-0 flex-1 py-3 text-start hover:text-accent"
              >
                <span className="block truncate">{c.title}</span>
                <span className="block text-sm text-muted">{formatRelative(c.updatedAt)}</span>
              </button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={t('delete', { title: c.title })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(c._id)}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
