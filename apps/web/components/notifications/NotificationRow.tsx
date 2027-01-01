'use client';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Heart,
  MessageCircle,
  UserPlus,
  MessageSquare,
  Briefcase,
  Calendar,
  Users2,
  Sparkles,
  Trophy,
  Bell,
  ShoppingBag,
  Star,
  AtSign,
  BellRing
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { notificationText } from '@/lib/notificationText';
import { formatRelative, cn } from '@/lib/utils';

const ICON: Record<string, LucideIcon> = {
  like: Heart,
  comment: MessageCircle,
  follow: UserPlus,
  friend_request: UserPlus,
  friend_accepted: UserPlus,
  message: MessageSquare,
  chat_mention: AtSign,
  community_invited: Users2,
  community_announcement: BellRing,
  job_match: Sparkles,
  job_application: Briefcase,
  application_status: Briefcase,
  event_new: Calendar,
  event_reminder: BellRing,
  event_announcement: BellRing,
  event_cancelled: Calendar,
  order_new: ShoppingBag,
  order_delivered: ShoppingBag,
  order_completed: ShoppingBag,
  review_new: Star,
  badge_unlocked: Trophy,
  level_up: Trophy,
  system: Bell
};

const CATEGORY_TONE: Record<string, string> = {
  social: 'var(--blue)',
  messages: 'var(--accent)',
  jobs: 'var(--accent)',
  events: 'var(--warning)',
  communities: 'var(--success)',
  system: 'var(--muted)'
};

interface Actor {
  handle?: string;
  name?: string;
  avatar?: string;
}

export interface NotificationRowData {
  _id: string;
  type: string;
  category: string;
  title?: string;
  body?: string;
  data?: { job?: string; status?: string; level?: number; badge?: string; reply?: boolean };
  href?: string;
  groupCount: number;
  lastAt: string;
  read: boolean;
  actor?: Actor | null;
  actors?: Actor[];
}

interface Props {
  notif: NotificationRowData;
  onClick?: () => void;
  variant?: 'row' | 'dropdown';
}

export function NotificationRow({ notif, onClick, variant = 'row' }: Props) {
  const t = useTranslations();
  const Icon = ICON[notif.type] ?? Bell;
  const tone = CATEGORY_TONE[notif.category] ?? 'var(--accent)';
  const visibleActors = (notif.actors ?? []).slice(0, 3);
  const { body } = notificationText(notif, t);

  const className = cn(
    'group block transition relative',
    variant === 'row' ? 'panel rounded-2xl p-4 hover-border' : 'rounded-xl p-3 hover:bg-surface'
  );

  const content = (
    <>
      {!notif.read && <span className="absolute top-3 end-3 size-2 rounded-full bg-accent" />}

      <div className="flex items-start gap-3">
        {/* Stacked actor avatars or category icon */}
        <div className="relative shrink-0">
          {visibleActors.length > 0 ? (
            <div className="flex -space-x-2">
              {visibleActors.map((a, i) => (
                <div key={i} style={{ zIndex: 3 - i }}>
                  <Avatar src={a?.avatar} name={a?.name ?? '—'} size="sm" ring />
                </div>
              ))}
            </div>
          ) : (
            <div className="size-9 rounded-xl grid place-items-center" style={{ background: 'var(--accent)' }}>
              <Icon size={14} />
            </div>
          )}
          {visibleActors.length > 0 && (
            <div
              className="absolute -bottom-1 -end-1 size-5 rounded-full grid place-items-center"
              style={{ background: tone }}
            >
              <Icon size={10} className="text-white" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className={cn('text-sm leading-snug', !notif.read && 'font-medium')}>
            <Headline notif={notif} actor={visibleActors[0]} />
          </p>
          {body && <p className="mt-0.5 text-xs text-muted line-clamp-2">{body}</p>}
          <p className="mt-1 text-2xs text-muted">{formatRelative(notif.lastAt)}</p>
        </div>
      </div>
    </>
  );

  return notif.href ? (
    <Link href={notif.href} onClick={onClick} className={className}>
      {content}
    </Link>
  ) : (
    <div onClick={onClick} className={className}>
      {content}
    </div>
  );
}

/** "Sara liked your post", "Sara and 2 others liked your post", or a plain sentence when nobody did it. */
function Headline({ notif, actor }: { notif: NotificationRowData; actor?: Actor }) {
  const t = useTranslations();
  const { byActor, text } = notificationText(notif, t);
  if (!byActor) return text;
  const name = notif.actor?.name ?? actor?.name ?? t('ui.notificationRow.someone');
  const bold = (chunks: React.ReactNode) => <span className="font-medium">{chunks}</span>;
  return (
    <>
      {notif.groupCount > 1
        ? t.rich('ui.notificationRow.grouped', { name, count: notif.groupCount - 1, b: bold })
        : bold(name)}{' '}
      {text}
    </>
  );
}
