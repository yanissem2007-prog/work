/**
 * One-off backfill: fill Job.skillsNorm for jobs created before the field
 * existed. New and edited jobs are kept in sync by model hooks. Idempotent —
 * safe to re-run.
 *
 * Run from repo root:  npm run migrate:skills
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { logger } from '../config/logger';
import { JobModel } from '../modules/jobs/jobs.model';
import { normSkills } from '../modules/jobs/skills';

const BATCH = 500;

type BulkOps = Parameters<typeof JobModel.bulkWrite>[0];

async function main(): Promise<void> {
  await connectDB();
  let ops: BulkOps = [];
  let total = 0;

  const flush = async () => {
    if (ops.length === 0) return;
    await JobModel.bulkWrite(ops);
    total += ops.length;
    ops = [];
  };

  for await (const job of JobModel.find({}).select('skills').lean().cursor()) {
    ops = [
      ...ops,
      { updateOne: { filter: { _id: job._id }, update: { $set: { skillsNorm: normSkills(job.skills) } } } }
    ];
    if (ops.length >= BATCH) await flush();
  }
  await flush();

  logger.info(`skillsNorm backfilled on ${total} job(s)`);
  await mongoose.disconnect();
}

main().catch((e) => {
  logger.error(e, 'skillsNorm backfill failed');
  process.exit(1);
});
