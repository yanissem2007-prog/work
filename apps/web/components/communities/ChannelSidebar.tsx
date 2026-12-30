'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Hash, Megaphone, BookOpen, Calendar, Plus, Settings, ChevronDown, ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Channel, Community, ChannelType } from '@work/types';
import { Badge } from '@/components/ui/Badge';
import { can } from '@/lib/communityPermissions';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

const ICONS: Record<ChannelType, LucideIcon> = {
  text: Hash,
  announcement: Megaphone,
  resource: BookOpen,
  event: Calendar
};

interface Props {
  community: Community;
  activeChannelId?: string;
  onSelect: (ch: Channel) => void;
  onCreateChannel: () => void;
  onInfo: () => void;
  /** Phones only: shown instead of the conversation. */
  open: boolean;
}

export function ChannelSidebar({ community, activeChannelId, onSelect, onCreateChannel, onInfo, open: shown }: Props) {
  const t = useTranslations('communities');
  const [open, setOpen] = useState<Record<ChannelType, boolean>>({
    announcement: true,
    text: true,
    resource: true,
    event: true
  });
  const role = community.viewer?.role;
  const groups: ChannelType[] = ['announcement', 'text', 'resource', 'event'];
  const canManage = can(role, 'channel.manage');

  return (
    <aside
      className={cn(
        'w-full shrink-0 flex-col border-e border-border bg-bg-elev md:flex md:w-60',
        shown ? 'flex' : 'hidden'
      )}
    >
      <header className="relative h-16 border-b border-border flex items-center px-4">
        <p className="font-display text-base truncate flex-1">{community.name}</p>
        <button onClick={onInfo} aria-label={t('info.open')} className="text-muted hover:text-fg p-2 -me-2 rounded">
          <Settings size={16} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-3">
        {groups.map((type) => {
          const channels = community.channels.filter((c) => c.type === type).sort((a, b) => a.position - b.position);
          if (channels.length === 0 && type !== 'text') return null;
          const Icon = ICONS[type];
          const isOpen = open[type];
          return (
            <div key={type}>
              <div className="flex items-center justify-between px-2 text-sm text-muted">
                <button
                  onClick={() => setOpen((s) => ({ ...s, [type]: !s[type] }))}
                  aria-expanded={isOpen}
                  className="flex flex-1 items-center gap-1 py-1 text-start hover:text-fg"
                >
                  {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} className="rtl:rotate-180" />}
                  {t(`channelModal.types.${type}.label`)}
                </button>
                {canManage && type === 'text' && (
                  <button
                    onClick={onCreateChannel}
                    aria-label={t('channelModal.title')}
                    className="p-1 hover:text-accent"
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>
              {isOpen &&
                channels.map((ch) => {
                  const active = ch._id === activeChannelId;
                  return (
                    <button
                      key={ch._id}
                      onClick={() => onSelect(ch)}
                      className={cn(
                        'relative w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition',
                        active ? 'text-fg' : 'text-muted hover:text-fg hover:bg-surface'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="ch-active"
                          className="absolute inset-0 rounded-lg bg-surface-2 border border-border"
                        />
                      )}
                      <Icon size={14} className="relative z-10 shrink-0" />
                      <span className="relative z-10 truncate">{ch.name}</span>
                    </button>
                  );
                })}
            </div>
          );
        })}
      </div>

      {role && (
        <footer className="p-2 border-t border-border">
          <Badge variant="soft" className="text-2xs">
            {t(`roleNames.${role}`)}
          </Badge>
        </footer>
      )}
    </aside>
  );
}
