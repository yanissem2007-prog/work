'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';

/** Opens the conversation with someone, creating it the first time. */
export function MessageButton({ userId, iconOnly, ...props }: ButtonProps & { userId: string; iconOnly?: boolean }) {
  const t = useTranslations('common');
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      const room = (await api.post(`/chat/rooms/dm/${userId}`)).data.data;
      router.push(`/messages?room=${room.id}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('actionFailed')));
      setBusy(false);
    }
  }

  return (
    <Button
      size={iconOnly ? 'icon' : 'sm'}
      variant="panel"
      disabled={busy}
      onClick={open}
      aria-label={iconOnly ? t('message') : undefined}
      {...props}
    >
      <MessageSquare size={iconOnly ? 16 : 14} /> {!iconOnly && t('message')}
    </Button>
  );
}
