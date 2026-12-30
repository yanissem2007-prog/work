import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { created, ok } from '../../utils/response';
import { plateService } from './plates.service';

export const plateRouter = Router();

const ClaimDto = z.object({ wilaya: z.string() });

plateRouter.post(
  '/',
  authRequired,
  asyncHandler(async (req, res) => {
    const { plate, issued } = await plateService.claim(req.user!.sub, ClaimDto.parse(req.body).wilaya);
    return issued ? created(res, plate) : ok(res, plate);
  })
);

plateRouter.get(
  '/:number',
  asyncHandler(async (req, res) => ok(res, await plateService.lookup(req.params.number)))
);
