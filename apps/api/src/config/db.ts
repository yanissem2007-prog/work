import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, { autoIndex: env.NODE_ENV !== 'production' });
  logger.info('mongo connected');
}

/** Production disables autoIndex, so missing indexes are created once the server is already answering. */
export async function ensureIndexes() {
  const results = await Promise.allSettled(Object.values(mongoose.models).map((m) => m.createIndexes()));
  for (const r of results) if (r.status === 'rejected') logger.error(r.reason, 'index creation failed');
}
