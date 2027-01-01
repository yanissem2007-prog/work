import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { isWilayaCode } from '@work/types/wilayas';
import { webUrl } from '../../utils/webUrl';
import { UserModel } from '../auth/auth.model';
import { LANGUAGE_LEVELS, ProfileModel } from './profile.model';
import { FollowModel } from '../posts/interactions.model';
import { authOptional, authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { socialRouter } from './social.routes';

export const userRouter = Router();

userRouter.use('/', socialRouter);

/** What anyone may see of a user. A whitelist, so new fields stay private by default. */
const PUBLIC_FIELDS =
  'handle name avatar headline bio location skills role companyName universityName emailVerified createdAt plate';

userRouter.get(
  '/search',
  authRequired,
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const users = q
      ? await UserModel.find({ $text: { $search: q } })
          .select('handle name avatar headline role')
          .limit(20)
          .lean()
      : [];
    return ok(res, users);
  })
);

userRouter.get(
  '/:handle',
  authOptional,
  asyncHandler(async (req, res) => {
    // Notifications link by id: handles can change.
    const key = req.params.handle;
    const user = await UserModel.findOne(
      isValidObjectId(key) ? { $or: [{ handle: key }, { _id: key }] } : { handle: key }
    )
      .select(PUBLIC_FIELDS)
      .lean();
    if (!user) throw new HttpError(404, 'NOT_FOUND', 'User');
    const profile = await ProfileModel.findOne({ userId: user._id }).lean();
    if (profile?.visibility === 'members' && !req.user) {
      throw new HttpError(401, 'MEMBERS_ONLY', 'Sign in to see this profile');
    }
    if (profile && req.user?.sub !== String(user._id)) {
      delete profile.preferences;
      delete profile.ai;
    }
    const [followers, following] = await Promise.all([
      FollowModel.countDocuments({ followingId: user._id }),
      FollowModel.countDocuments({ followerId: user._id })
    ]);
    return ok(res, { ...user, id: String(user._id), profile, counts: { followers, following } });
  })
);

const UpdateUserDto = z.object({
  name: z.string().min(2).max(80).optional(),
  headline: z.string().max(160).optional(),
  bio: z.string().max(1000).optional(),
  location: z.string().max(120).optional(),
  universityName: z.string().trim().max(120).optional(),
  skills: z.array(z.string()).max(40).optional(),
  avatar: z.string().max(500).optional() // absolute URL or relative /uploads path
});

userRouter.patch(
  '/me',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = UpdateUserDto.parse(req.body);
    const updated = await UserModel.findByIdAndUpdate(req.user!.sub, { $set: data }, { returnDocument: 'after' })
      .select('-passwordHash -oauth')
      .lean();
    return ok(res, updated);
  })
);

/** An empty box removes the link. */
const socialUrl = webUrl.or(z.literal('')).optional();

const UpdateProfileDto = z.object({
  cover: z.string().max(500).optional(), // absolute URL or relative /uploads path
  pronouns: z.string().max(30).optional(),
  experience: z
    .array(
      z.object({
        company: z.string(),
        role: z.string(),
        start: z.string().optional(),
        end: z.string().optional(),
        current: z.boolean().optional(),
        description: z.string().optional(),
        location: z.string().optional()
      })
    )
    .optional(),
  education: z
    .array(
      z.object({
        school: z.string(),
        degree: z.string().optional(),
        field: z.string().optional(),
        start: z.string().optional(),
        end: z.string().optional(),
        description: z.string().optional()
      })
    )
    .optional(),
  portfolio: z
    .array(
      z.object({
        title: z.string(),
        url: webUrl.optional(),
        image: webUrl.optional(),
        description: z.string().optional()
      })
    )
    .optional(),
  socials: z
    .object({
      twitter: socialUrl,
      github: socialUrl,
      linkedin: socialUrl,
      website: socialUrl,
      dribbble: socialUrl
    })
    .optional(),
  languages: z
    .array(z.object({ name: z.string().trim().min(1).max(40), level: z.enum(LANGUAGE_LEVELS) }))
    .max(12)
    .optional(),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        issuer: z.string().trim().max(120).optional(),
        year: z.number().int().min(1950).max(2100).optional(),
        url: webUrl.optional()
      })
    )
    .max(20)
    .optional(),
  visibility: z.enum(['public', 'members']).optional(),
  preferences: z
    .object({
      remote: z.boolean(),
      wilayas: z.array(z.string().refine(isWilayaCode, 'Unknown wilaya')).max(5),
      salaryMin: z.number().int().min(0).max(100_000_000).nullable()
    })
    .optional(),
  openToWork: z.boolean().optional(),
  hiring: z.boolean().optional()
});

userRouter.patch(
  '/me/profile',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = UpdateProfileDto.parse(req.body);
    const p = await ProfileModel.findOneAndUpdate(
      { userId: req.user!.sub },
      { $set: data },
      { returnDocument: 'after', upsert: true }
    ).lean();
    return ok(res, p);
  })
);
