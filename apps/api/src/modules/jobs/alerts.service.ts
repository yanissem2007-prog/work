import type { Types } from 'mongoose';
import { wilayaName } from '@work/types/wilayas';
import { logger } from '../../config/logger';
import { notify } from '../notifications/notify.service';
import { WilayaWatchModel } from '../wilayas/wilayas.model';
import { JobAlertModel } from './alerts.model';
import { CompanyModel } from './company.model';
import { JobModel } from './jobs.model';
import { JobQuery, buildJobFilter } from './jobs.query';

/** The filters of a search, without its paging. Unknown parameters are refused. */
export const AlertQuery = JobQuery.omit({ sort: true, limit: true, cursor: true }).strict();

/** People whose saved search finds this job. */
async function alertedUsers(jobId: Types.ObjectId): Promise<string[]> {
  const users: string[] = [];
  for await (const alert of JobAlertModel.find().lean().cursor()) {
    const query = AlertQuery.safeParse(alert.query);
    if (!query.success) continue;
    const filter = await buildJobFilter({ ...query.data, sort: 'recent', limit: 1 });
    if (await JobModel.exists({ $and: [{ _id: jobId }, filter] })) users.push(String(alert.userId));
  }
  return users;
}

/**
 * Tells everyone waiting for a job like this one: those who follow its wilaya
 * and those whose alert matches. `announcedAt` is claimed atomically, so a job
 * edited or reopened later is never announced twice.
 */
export async function announceJob(jobId: Types.ObjectId | string): Promise<void> {
  try {
    const job = await JobModel.findOneAndUpdate(
      { _id: jobId, status: 'open', announcedAt: null },
      { $set: { announcedAt: new Date() } },
      { returnDocument: 'after' }
    ).lean();
    if (!job) return;

    const [company, watchers, alerted] = await Promise.all([
      CompanyModel.findById(job.companyId).select('name').lean(),
      job.wilaya ? WilayaWatchModel.find({ wilaya: job.wilaya }).distinct('userId') : [],
      alertedUsers(job._id)
    ]);
    const readers = new Set([...watchers.map(String), ...alerted]);
    readers.delete(String(job.recruiterId));

    for (const userId of readers) {
      await notify({
        userId,
        type: 'job_match',
        // Names only: the reader may use any of the three languages.
        title: [job.title, company?.name].filter(Boolean).join(' · '),
        body: job.wilaya ? `${job.wilaya} ${wilayaName(job.wilaya)}` : undefined,
        target: { kind: 'job', id: String(job._id) },
        href: `/jobs/${job._id}`,
        groupable: false
      });
    }
  } catch (e) {
    logger.error(e, 'job announcement failed');
  }
}
