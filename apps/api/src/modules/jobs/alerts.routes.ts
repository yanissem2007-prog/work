import { Router } from 'express';
import { authRequired } from '../../middleware/auth';
import { HttpError } from '../../middleware/error';
import { asyncHandler } from '../../utils/asyncHandler';
import { created, ok } from '../../utils/response';
import { JobAlertModel } from './alerts.model';
import { AlertQuery } from './alerts.service';

export const MAX_ALERTS = 10;

/** Mounted at /jobs/alerts. */
export const alertRouter = Router();
alertRouter.use(authRequired);

const listFor = async (userId: string) =>
  (await JobAlertModel.find({ userId }).sort({ createdAt: -1 }).lean()).map(({ _id, query, createdAt }) => ({
    _id,
    query,
    createdAt
  }));

alertRouter.get(
  '/',
  asyncHandler(async (req, res) => ok(res, await listFor(req.user!.sub)))
);

alertRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user!.sub;
    AlertQuery.parse(req.body);
    const entries = Object.entries(req.body as Record<string, string>).sort(([a], [b]) => a.localeCompare(b));
    if (!entries.length) throw new HttpError(400, 'VALIDATION', 'Choose at least one filter');
    if ((await JobAlertModel.countDocuments({ userId })) >= MAX_ALERTS) {
      throw new HttpError(409, 'ALERT_LIMIT', `You can keep up to ${MAX_ALERTS} alerts`);
    }
    const key = new URLSearchParams(entries).toString();
    await JobAlertModel.updateOne(
      { userId, key },
      { $setOnInsert: { userId, key, query: Object.fromEntries(entries) } },
      { upsert: true }
    );
    return created(res, await listFor(userId));
  })
);

alertRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { deletedCount } = await JobAlertModel.deleteOne({ _id: req.params.id, userId: req.user!.sub });
    if (!deletedCount) throw new HttpError(404, 'NOT_FOUND', 'Alert');
    return ok(res, await listFor(req.user!.sub));
  })
);
