import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { HttpError } from '../../middleware/error';
import { AiUsageModel } from './usage.model';

/** Who the current request is for, so that model calls deep below can be counted. */
const caller = new AsyncLocalStorage<string>();
const DUPLICATE_KEY = 11000;

const today = () => new Date().toISOString().slice(0, 10);

/** Counts one request, unless the day's allowance is spent. Atomic: parallel requests cannot pass the limit. */
async function spend(userId: string): Promise<boolean> {
  const key = { userId, day: today() };
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      // Over the limit nothing matches, and the insert is refused by the unique index.
      await AiUsageModel.updateOne(
        { ...key, requests: { $lt: env.AI_DAILY_LIMIT } },
        { $inc: { requests: 1 } },
        { upsert: true }
      );
      return true;
    } catch (e) {
      if ((e as { code?: number }).code !== DUPLICATE_KEY) throw e;
      // Either the limit, or two first requests at once: the second try tells.
    }
  }
  return false;
}

/** In front of every route that calls the model. Runs after sign-in. */
export async function metered(req: Request, _res: Response, next: NextFunction) {
  try {
    const userId = req.user!.sub;
    if (!(await spend(userId))) {
      throw new HttpError(429, 'AI_DAILY_LIMIT', `You used your ${env.AI_DAILY_LIMIT} AI requests for today`);
    }
    caller.run(userId, next);
  } catch (e) {
    next(e);
  }
}

interface Tokens {
  prompt_tokens?: number;
  completion_tokens?: number;
}

/** Adds what the provider says it read and wrote. Never fails the request. */
export async function recordTokens(tokens: Tokens | null | undefined, userId = caller.getStore()): Promise<void> {
  if (!tokens) return;
  try {
    await AiUsageModel.updateOne(
      { userId, day: today() },
      { $inc: { tokensIn: tokens.prompt_tokens ?? 0, tokensOut: tokens.completion_tokens ?? 0 } },
      { upsert: true }
    );
  } catch (e) {
    logger.warn(e, 'AI usage was not recorded');
  }
}

export async function usageToday(userId: string) {
  const row = await AiUsageModel.findOne({ userId, day: today() }).lean();
  return { used: row?.requests ?? 0, limit: env.AI_DAILY_LIMIT };
}

/** Site totals per day, newest first, for the people who watch the bill. */
export async function usageSummary(days: number) {
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const rows = await AiUsageModel.aggregate<{
    _id: string;
    requests: number;
    tokensIn: number;
    tokensOut: number;
    members: number;
  }>([
    { $match: { day: { $gte: since } } },
    {
      $group: {
        _id: '$day',
        requests: { $sum: '$requests' },
        tokensIn: { $sum: '$tokensIn' },
        tokensOut: { $sum: '$tokensOut' },
        members: { $sum: { $cond: [{ $gt: ['$requests', 0] }, 1, 0] } }
      }
    },
    { $sort: { _id: -1 } }
  ]);
  return rows.map(({ _id, ...row }) => ({ day: _id, ...row }));
}
