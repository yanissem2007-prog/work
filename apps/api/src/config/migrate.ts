import { JobModel } from '../modules/jobs/jobs.model';
import { logger } from './logger';

/**
 * Fills fields added after some jobs were created. Saving runs the same model
 * hooks as a new job, so there is a single definition of each derived field.
 * Safe to run on every boot: it only touches jobs that miss them.
 */
export async function migrateJobs(): Promise<number> {
  let count = 0;
  for await (const job of JobModel.find({ searchText: null }).select('+skillsNorm').cursor()) {
    job.markModified('title');
    // Old jobs are not news: do not notify anyone about them.
    job.announcedAt ??= job.createdAt;
    await job.save({ timestamps: false, validateModifiedOnly: true });
    count += 1;
  }
  if (count) logger.info(`${count} job(s) migrated`);
  return count;
}
