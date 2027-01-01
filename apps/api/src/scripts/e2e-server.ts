import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Self-contained API for end-to-end tests: in-memory MongoDB, mocked Redis
 * (NODE_ENV=test), the Algerian demo seed and no background jobs. Started by
 * apps/web/playwright.config.ts so E2E runs without Docker or cloud services.
 */
async function main() {
  const mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongo.getUri('work-e2e');
  process.env.JWT_ACCESS_SECRET ??= 'e2e-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET ??= 'e2e-refresh-secret-0123456789';
  // Never the developer's own key: answers would vary, and cost.
  process.env.OPENAI_API_KEY = '';
  process.env.CORS_ORIGIN ??= 'http://localhost:3000';

  // Imported after env is set: config is validated at import time.
  const { connectDB } = await import('../config/db');
  const { createApp } = await import('../app');
  const { attachSockets } = await import('../sockets');
  const { runSeed } = await import('./seed');
  const { env } = await import('../config/env');

  await connectDB();
  await runSeed();

  const server = http.createServer(createApp());
  attachSockets(server);
  server.listen(env.PORT, () => console.log(`e2e api ready on :${env.PORT}`));

  const stop = async () => {
    server.close();
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
