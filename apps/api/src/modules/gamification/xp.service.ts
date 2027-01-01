import { XP_EVENTS, BADGES, levelFromXp, type XpEventId, type UserStats } from './catalog';
import { XpEventModel, ProfileGameModel } from './gamification.model';
import { getIO } from '../../sockets/registry';
import { NotificationModel } from '../notifications/notifications.model';
import { logger } from '../../config/logger';

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

/** Mongo map keys cannot contain dots, so event ids are stored with ':' instead. */
export const countKey = (type: string) => type.replace(/\./g, ':');
const decodeCounts = (counts?: Map<string, number>): UserStats['counts'] =>
  Object.fromEntries([...(counts ?? new Map<string, number>())].map(([k, v]) => [k.replace(/:/g, '.'), v]));

export interface AwardResult {
  awarded: number;
  totalXp: number;
  level: number;
  leveledUp: boolean;
  newBadges: string[];
}

/**
 * Award XP for an event. Idempotent for `oncePerLife`. Respects `dailyCap`.
 * Atomic-ish: profile aggregate doc is upserted; events are write-then-aggregate.
 */
export async function awardXp(
  userId: string,
  type: XpEventId,
  meta?: Record<string, unknown>
): Promise<AwardResult | null> {
  const rule = XP_EVENTS[type];
  if (!rule) return null;
  try {
    // Cooldown / cap checks
    if ('oncePerLife' in rule && rule.oncePerLife) {
      const exists = await XpEventModel.exists({ userId, type });
      if (exists) return null;
    }
    if ('dailyCap' in rule && rule.dailyCap) {
      const since = new Date();
      since.setUTCHours(0, 0, 0, 0);
      const earnedToday = await XpEventModel.aggregate([
        {
          $match: {
            userId: typeof userId === 'string' ? new (await import('mongoose')).Types.ObjectId(userId) : userId,
            type,
            createdAt: { $gte: since }
          }
        },
        { $group: { _id: null, sum: { $sum: '$xp' } } }
      ]);
      const got = earnedToday[0]?.sum ?? 0;
      if (got >= rule.dailyCap) return null;
    }

    await XpEventModel.create({ userId, type, xp: rule.xp, meta });

    // Update aggregate profile
    const profile = await ProfileGameModel.findOneAndUpdate(
      { userId },
      {
        $inc: { totalXp: rule.xp, [`counts.${countKey(type)}`]: 1 }
      },
      { returnDocument: 'after', upsert: true }
    );

    // Streak — every awarded event counts as "active today"
    const today = dayKey();
    const last = profile.streak?.lastActiveDay;
    if (last !== today) {
      const yesterday = dayKey(new Date(Date.now() - 86_400_000));
      const next = last === yesterday ? (profile.streak?.current ?? 0) + 1 : 1;
      profile.set('streak', {
        current: next,
        best: Math.max(profile.streak?.best ?? 0, next),
        lastActiveDay: today
      });
    }

    // Level
    const prevLevel = profile.level ?? 1;
    const { level } = levelFromXp(profile.totalXp);
    profile.level = level;
    const leveledUp = level > prevLevel;

    // Badges
    const stats: UserStats = {
      level: profile.level,
      totalXp: profile.totalXp,
      counts: decodeCounts(profile.counts),
      bestStreak: profile.streak?.best ?? 0,
      currentStreak: profile.streak?.current ?? 0
    };
    const owned = new Set((profile.badges ?? []).map((b) => b.id));
    const newBadges: string[] = [];
    for (const b of BADGES) {
      if (!owned.has(b.id) && b.check(stats)) {
        profile.badges.push({ id: b.id, awardedAt: new Date() });
        newBadges.push(b.id);
      }
    }

    await profile.save();

    // Side effects: notification + socket push
    const io = getIO();
    if (leveledUp) {
      await NotificationModel.create({
        userId,
        type: 'level_up',
        category: 'system',
        title: `Level ${level} reached`,
        data: { level },
        read: false
      });
      io?.to(`user:${userId}`).emit('notif:push', { kind: 'gamification', event: 'level-up', level });
    }
    for (const id of newBadges) {
      const def = BADGES.find((b) => b.id === id);
      await NotificationModel.create({
        userId,
        type: 'badge_unlocked',
        category: 'system',
        title: `Badge unlocked: ${def?.name ?? id}`,
        body: def?.description,
        data: { badge: id },
        read: false
      });
      io?.to(`user:${userId}`).emit('notif:push', { kind: 'gamification', event: 'badge', badge: def });
    }
    io?.to(`user:${userId}`).emit('xp:awarded', { type, xp: rule.xp, totalXp: profile.totalXp, level: profile.level });

    return {
      awarded: rule.xp,
      totalXp: profile.totalXp,
      level: profile.level,
      leveledUp,
      newBadges
    };
  } catch (e) {
    logger.error(e, `xp award failed (${type})`);
    return null;
  }
}
