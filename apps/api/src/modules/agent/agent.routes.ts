import { Router } from 'express';
import { authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { agentService } from './agent.service';

export const agentRouter = Router();

/** The user's career brief: readiness + ranked missions, adapted to their role. */
agentRouter.get(
  '/brief',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await agentService.buildBrief(req.user!.sub, req.user!.role)))
);
