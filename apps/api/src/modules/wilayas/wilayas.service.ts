import { WILAYAS } from '@work/types/wilayas';
import { JobModel } from '../jobs/jobs.model';
import { visibleJobs } from '../jobs/jobs.query';
import { HttpError } from '../../middleware/error';
import { WilayaWatchModel } from './wilayas.model';

export const MAX_WATCHES = 5;

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

export const wilayaService = {
  /** The market at a glance: open roles and typical pay in every wilaya. */
  async overview() {
    const rows = await JobModel.aggregate<{ _id: string | null; openJobs: number; pay: Array<number | null> }>([
      { $match: visibleJobs() },
      {
        $group: {
          _id: { $cond: ['$remote', 'remote', '$wilaya'] },
          openJobs: { $sum: 1 },
          pay: { $push: { $avg: ['$salaryMin', '$salaryMax'] } }
        }
      }
    ]);
    const byCode = new Map(rows.map((r) => [r._id, r]));
    return {
      total: rows.reduce((sum, r) => sum + r.openJobs, 0),
      remote: byCode.get('remote')?.openJobs ?? 0,
      wilayas: WILAYAS.map(({ code }) => {
        const row = byCode.get(code);
        return {
          code,
          openJobs: row?.openJobs ?? 0,
          medianSalary: median((row?.pay ?? []).filter((n): n is number => typeof n === 'number'))
        };
      })
    };
  },

  async watching(userId: string): Promise<string[]> {
    return (await WilayaWatchModel.find({ userId }).sort({ wilaya: 1 }).lean()).map((w) => w.wilaya);
  },

  async watch(userId: string, wilaya: string): Promise<string[]> {
    const current = await this.watching(userId);
    if (!current.includes(wilaya)) {
      if (current.length >= MAX_WATCHES) {
        throw new HttpError(409, 'WATCH_LIMIT', `You can follow up to ${MAX_WATCHES} wilayas`);
      }
      await WilayaWatchModel.updateOne({ userId, wilaya }, { $setOnInsert: { userId, wilaya } }, { upsert: true });
    }
    return this.watching(userId);
  },

  async unwatch(userId: string, wilaya: string): Promise<string[]> {
    await WilayaWatchModel.deleteOne({ userId, wilaya });
    return this.watching(userId);
  }
};
