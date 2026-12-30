import 'dotenv/config';
import http from 'http';
import { createApp } from './app';
import { connectDB, ensureIndexes } from './config/db';
import { connectRedis, disconnectRedis } from './config/redis';
import { attachSockets } from './sockets';
import { logger } from './config/logger';
import { env } from './config/env';
import { migrateJobs } from './config/migrate';
import { startJobs, stopJobs } from './config/jobs';
import { initSentry } from './config/sentry';

async function main() {
  initSentry();
  await connectDB();
  await connectRedis();

  const app = createApp();
  const server = http.createServer(app);
  attachSockets(server);

  server.listen(env.PORT, () => {
    logger.info(`API listening on :${env.PORT}`);
  });

  await startJobs();
  await ensureIndexes();
  await migrateJobs().catch((e) => logger.error(e, 'job migration failed'));

  const shutdown = async () => {
    logger.info('shutting down');
    await stopJobs();
    server.close();
    await disconnectRedis();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  logger.error(e);
  process.exit(1);
});
