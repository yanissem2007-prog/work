import Redis from 'ioredis';
import { env } from './env';
import { logger } from './logger';
import { mongoStore, type KeyValueStore } from './mongoStore';

const CONNECT_TIMEOUT_MS = 5_000;

/**
 * Redis is an accelerator here, not a requirement. The app starts on the
 * MongoDB store and moves to Redis once it answers; if Redis goes away (free
 * tiers delete idle databases) it moves back instead of taking the API down.
 */
function initialStore(): KeyValueStore {
  if (env.NODE_ENV !== 'test') return mongoStore;
  // Under test an in-memory mock keeps integration tests hermetic.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RedisMock = require('ioredis-mock');
  return new RedisMock() as KeyValueStore;
}

let active = initialStore();
let client: Redis | null = null;

export const redis: KeyValueStore = {
  get: (key) => active.get(key),
  set: (key, value, mode, ttl) => active.set(key, value, mode, ttl),
  del: (...keys) => active.del(...keys),
  keys: (pattern) => active.keys(pattern),
  ttl: (key) => active.ttl(key),
  incr: (key) => active.incr(key),
  expire: (key, ttl) => active.expire(key, ttl),
  sadd: (key, member) => active.sadd(key, member),
  srem: (key, member) => active.srem(key, member),
  flushall: () => active.flushall()
};

/** The live Redis connection, or null when the app runs on MongoDB alone. */
export const redisClient = (): Redis | null => client;

/** Tries REDIS_URL once at boot. Never throws: without Redis the MongoDB store stays in place. */
export async function connectRedis(): Promise<boolean> {
  if (!env.REDIS_URL) {
    logger.info('REDIS_URL not set — using the MongoDB store');
    return false;
  }
  const candidate = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: CONNECT_TIMEOUT_MS,
    maxRetriesPerRequest: 1,
    // No retry while probing; afterwards back off up to 30s.
    retryStrategy: (attempt) => (client ? Math.min(attempt * 500, 30_000) : null)
  });
  candidate.on('error', (err) => logger.warn({ err: err.message }, 'redis error'));

  try {
    await candidate.connect();
    await candidate.ping();
  } catch {
    candidate.disconnect();
    logger.warn('Redis unreachable — using the MongoDB store');
    return false;
  }

  client = candidate;
  active = candidate as unknown as KeyValueStore;
  candidate.on('close', () => {
    active = mongoStore;
  });
  candidate.on('ready', () => {
    active = candidate as unknown as KeyValueStore;
  });
  logger.info('redis connected');
  return true;
}

export async function disconnectRedis(): Promise<void> {
  const current = client;
  client = null;
  active = mongoStore;
  await current?.quit().catch(() => undefined);
}
