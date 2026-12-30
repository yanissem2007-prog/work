import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import IORedis from 'ioredis';
import { env } from './env';
import { logger } from './logger';
import { redisClient } from './redis';
import { tickReminders } from '../modules/events/reminders';
import { broadcastTrending } from '../modules/trending/trending.routes';
import { runWeeklyDigest } from '../modules/digest/digest.service';

/**
 * Background jobs on BullMQ instead of in-process setInterval.
 *
 * Why: with N API instances behind a load balancer, setInterval fires on every
 * instance → duplicated work (N× notifications, N× broadcasts). BullMQ job
 * schedulers are deduplicated through Redis, so each tick runs exactly once no
 * matter how many instances are up. The worker runs in-process here (so it can
 * reach Socket.io), but can be split into a dedicated worker dyno later with no
 * code change.
 *
 * Without Redis there is only one instance to coordinate, so plain timers do
 * the same work.
 */

const QUEUE = 'work-jobs';
const TICK_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const JOB_OPTS = { removeOnComplete: { count: 20 }, removeOnFail: { count: 50 } } as const;

// BullMQ needs `maxRetriesPerRequest: null`, AND the Queue and the (blocking)
// Worker must use SEPARATE connections — a shared one deadlocks because the
// worker's BRPOPLPUSH blocks every other command on that socket.
const newConn = () => new IORedis(env.REDIS_URL!, { maxRetriesPerRequest: null });
// BullMQ bundles its own ioredis copy, so the app's (structurally identical)
// instance needs a nominal bridge to BullMQ's ConnectionOptions type.
const asBullConnection = (conn: IORedis): ConnectionOptions => conn as unknown as ConnectionOptions;
const digestEnabled = env.NODE_ENV === 'production' || process.env.RUN_DIGEST_LOOP === 'true';

let queue: Queue | null = null;
let worker: Worker | null = null;
let connections: IORedis[] = [];
let timers: NodeJS.Timeout[] = [];

async function run(name: string): Promise<unknown> {
  switch (name) {
    case 'reminders':
      return tickReminders();
    case 'trending':
      return broadcastTrending();
    case 'digest':
      return runWeeklyDigest();
    default:
      return;
  }
}

function startTimers(): void {
  const tick = (name: string) => () => {
    run(name).catch((err) => logger.error(err, `job ${name} failed`));
  };
  tick('reminders')();
  tick('trending')();
  timers = [setInterval(tick('reminders'), TICK_MS), setInterval(tick('trending'), TICK_MS)];
  if (digestEnabled) {
    const isSunday = () => new Date().getUTCDay() === 0;
    timers.push(setInterval(() => isSunday() && tick('digest')(), DAY_MS));
  }
  logger.info('jobs started on in-process timers (no Redis)');
}

export async function startJobs(): Promise<void> {
  if (!redisClient()) return startTimers();

  const queueConn = newConn();
  const workerConn = newConn();
  connections = [queueConn, workerConn];
  queue = new Queue(QUEUE, { connection: asBullConnection(queueConn) });

  // Recurring schedules (deduped across instances).
  await queue.upsertJobScheduler('reminders', { every: 60_000 }, { name: 'reminders', opts: JOB_OPTS });
  await queue.upsertJobScheduler('trending', { every: 60_000 }, { name: 'trending', opts: JOB_OPTS });
  if (digestEnabled) {
    await queue.upsertJobScheduler('digest', { pattern: '0 12 * * 0', tz: 'UTC' }, { name: 'digest', opts: JOB_OPTS });
  } else {
    await queue.removeJobScheduler('digest').catch(() => {});
  }

  // Fire reminders + trending once now so trending is fresh on boot.
  await queue.add('reminders', {}, JOB_OPTS);
  await queue.add('trending', {}, JOB_OPTS);

  worker = new Worker(QUEUE, (job) => run(job.name), { connection: asBullConnection(workerConn), concurrency: 2 });

  worker.on('failed', (job, err) => logger.error(err, `job ${job?.name ?? '?'} failed`));
  // An unhandled 'error' event would take the whole process down.
  queue.on('error', (err) => logger.warn({ err: err.message }, 'job queue error'));
  worker.on('error', (err) => logger.warn({ err: err.message }, 'job worker error'));
  logger.info(`BullMQ jobs started (reminders 60s · trending 60s · digest ${digestEnabled ? 'weekly' : 'off'})`);
}

export async function stopJobs(): Promise<void> {
  // force=true: don't wait for an in-flight job to finish — this keeps shutdown
  // (and tsx hot-reload) fast instead of blocking on the worker's BRPOPLPUSH.
  await worker?.close(true).catch(() => {});
  await queue?.close().catch(() => {});
  await Promise.all(connections.map((c) => c.quit().catch(() => {})));
  timers.forEach(clearInterval);
  connections = [];
  timers = [];
}
