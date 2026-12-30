import { Router } from 'express';
import { isWilayaCode } from '@work/types/wilayas';
import { authRequired } from '../../middleware/auth';
import { HttpError } from '../../middleware/error';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { wilayaService } from './wilayas.service';

export const wilayaRouter = Router();

const codeOf = (raw: string): string => {
  if (!isWilayaCode(raw)) throw new HttpError(404, 'NOT_FOUND', 'Wilaya');
  return raw;
};

wilayaRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    // Public and identical for everyone: let the edge keep it for a minute.
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=600');
    return ok(res, await wilayaService.overview());
  })
);

wilayaRouter.get(
  '/watching',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await wilayaService.watching(req.user!.sub)))
);

wilayaRouter.put(
  '/:code/watch',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await wilayaService.watch(req.user!.sub, codeOf(req.params.code))))
);

wilayaRouter.delete(
  '/:code/watch',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await wilayaService.unwatch(req.user!.sub, codeOf(req.params.code))))
);
