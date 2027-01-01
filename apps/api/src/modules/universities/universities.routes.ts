import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { UserModel } from '../auth/auth.model';
import { CommunityModel } from '../communities/communities.model';
import { EventModel } from '../events/events.model';
import { hydrate } from '../events/events.routes';

const LIST_LIMIT = 60;
const PAGE_LIMIT = 12;
const CARD = 'handle name universityName avatar headline location';
/** Students type the name themselves: accents and capitals must not matter. */
const SAME_NAME = { locale: 'fr', strength: 1 } as const;

export const universityRouter = Router();

universityRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const universities = await UserModel.find({ role: 'university', universityName: { $nin: [null, ''] } })
      .select(CARD)
      .sort({ universityName: 1 })
      .limit(LIST_LIMIT)
      .lean();
    return ok(res, universities);
  })
);

/** What an institution shows: its communities, its coming events and how many students name it. */
universityRouter.get(
  '/:handle',
  asyncHandler(async (req, res) => {
    const university = await UserModel.findOne({ handle: req.params.handle, role: 'university' }).select(CARD).lean();
    if (!university) throw new HttpError(404, 'NOT_FOUND', 'University');

    const [communities, events, students] = await Promise.all([
      CommunityModel.find({ ownerId: university._id, visibility: 'public' })
        .select('slug name description icon accent membersCount')
        .sort({ membersCount: -1 })
        .limit(PAGE_LIMIT)
        .lean(),
      EventModel.find({
        hostType: 'university',
        hostId: university._id,
        status: 'published',
        endsAt: { $gte: new Date() }
      })
        .sort({ startsAt: 1 })
        .limit(PAGE_LIMIT)
        .lean(),
      university.universityName
        ? UserModel.countDocuments({ role: 'student', universityName: university.universityName }).collation(SAME_NAME)
        : 0
    ]);
    return ok(res, { ...university, communities, events: await hydrate(events), students });
  })
);
