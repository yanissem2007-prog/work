import Redis from 'ioredis';
import { env } from './env';

// Under test we swap the real client for an in-memory mock (ioredis-mock),
// so integration tests need no running Redis and stay hermetic. Everywhere
// else this is the genuine ioredis connection.
function createClient(): Redis {
  if (env.NODE_ENV === 'test') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RedisMock = require('ioredis-mock');
    return new RedisMock() as unknown as Redis;
  }
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
}

export const redis = createClient();
export const pub = redis.duplicate();
export const sub = redis.duplicate();
