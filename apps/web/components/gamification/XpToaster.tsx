'use client';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { useSocket } from '@/providers/SocketProvider';
import { useQueryClient } from '@tanstack/react-query';

/**
 * Subscribes to xp:awarded + notif:push (gamification kind) and shows
 * premium toasts. Mounted globally in AppShell.
 */
interface GamificationNotif {
  kind?: string;
  event?: string;
  level?: number;
  badge?: { name?: string; description?: string };
}

export function XpToaster() {
  const t = useTranslations('ui.xpToaster');
  const tOnboarding = useTranslations('onboarding');
  const socket = useSocket();
  const qc = useQueryClient();

  useEffect(() => {
    if (!socket) return;
    const onXp = (p: { type: string; xp: number; level: number; totalXp: number }) => {
      toast(tOnboarding('xpGain', { xp: p.xp }), {
        description: p.type.replaceAll('.', ' · '),
        duration: 2000
      });
      qc.invalidateQueries({ queryKey: ['gamification', 'me'] });
    };
    const onNotif = (p: GamificationNotif | null | undefined) => {
      if (p?.kind !== 'gamification') return;
      if (p.event === 'level-up') {
        toast.success(t('levelUp', { level: p.level ?? 0 }), { duration: 4500 });
      } else if (p.event === 'badge' && p.badge) {
        toast.success(t('badgeUnlocked', { name: p.badge.name ?? '' }), {
          description: p.badge.description,
          duration: 5000
        });
      }
      qc.invalidateQueries({ queryKey: ['gamification', 'me'] });
    };
    socket.on('xp:awarded', onXp);
    socket.on('notif:push', onNotif);
    return () => {
      socket.off('xp:awarded', onXp);
      socket.off('notif:push', onNotif);
    };
  }, [socket, qc, t, tOnboarding]);

  return null;
}
