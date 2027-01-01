import type { useTranslations } from 'next-intl';
import { formatFull } from './utils';

type Translate = ReturnType<typeof useTranslations>;

export interface NotificationData {
  job?: string;
  status?: string;
  level?: number;
  badge?: string;
  reply?: boolean;
  interviewAt?: string;
  interviewCancelled?: string;
  company?: string;
  event?: string;
}

/** What can happen to a company, as sent by the API. */
const COMPANY_EVENTS = ['verified', 'refused', 'joined'];

interface Notification {
  type: string;
  title?: string;
  body?: string;
  groupCount: number;
  data?: NotificationData;
}

/** These say what the actor did, so the sentence starts with their name. */
const BY_SOMEONE = ['like', 'comment', 'follow', 'friend_request', 'friend_accepted', 'job_application'];

/**
 * The sentence shown for a notification, in the reader's language. Types with no
 * translation, and rows saved before `data` existed, keep the stored title.
 */
export function notificationText(n: Notification, t: Translate): { byActor: boolean; text: string; body?: string } {
  const { job, status, level, badge, reply, interviewAt, interviewCancelled, company, event } = n.data ?? {};
  const byActor = BY_SOMEONE.includes(n.type);
  const many = n.groupCount > 1 ? 'yes' : 'no';
  const say = (text: string, body = n.body) => ({ byActor, text, body });

  switch (n.type) {
    case 'like':
    case 'follow':
    case 'friend_request':
      return say(t(`ui.notificationRow.text.${n.type}`, { many }));
    case 'comment':
      return say(t(`ui.notificationRow.text.${reply ? 'reply' : 'comment'}`, { many }));
    case 'job_application':
      if (job) return say(t('ui.notificationRow.text.job_application', { job }));
      break;
    case 'application_status':
      if (interviewAt) return say(t('ui.notificationRow.text.interview', { date: formatFull(interviewAt) }));
      if (interviewCancelled) return say(t('ui.notificationRow.text.interviewCancelled'));
      if (status) {
        return say(t('ui.notificationRow.text.application_status', { status: t(`jobs.applicationStatus.${status}`) }));
      }
      break;
    case 'system':
      if (company && event && COMPANY_EVENTS.includes(event)) {
        return say(t(`ui.notificationRow.text.company_${event}`, { company }));
      }
      break;
    case 'level_up':
      if (level) return say(t('ui.notificationRow.text.level_up', { level }));
      break;
    case 'badge_unlocked':
      if (badge) {
        const name = t(`badges.items.${badge}.name`);
        return say(t('ui.notificationRow.text.badge_unlocked', { name }), t(`badges.items.${badge}.description`));
      }
      break;
  }
  return say(n.title ?? n.type.replaceAll('_', ' '));
}
