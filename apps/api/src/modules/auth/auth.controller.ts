import { z } from 'zod';
import type { Request, Response } from 'express';
import { authService } from './auth.service';
import { UserModel } from './auth.model';
import { ok, created } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { awardXp } from '../gamification/xp.service';
import { REFRESH_COOKIE, clearRefreshCookieOpts, refreshCookieOpts as cookieOpts } from '../../config/cookies';

/** Roles a visitor may pick at sign-up; staff roles (admin, moderator) are granted, never self-assigned. */
const SELF_SERVE_ROLES = ['student', 'recruiter', 'company', 'university'] as const;

const RegisterDto = z
  .object({
    email: z.string().email(),
    password: z.string().min(8).max(120),
    name: z.string().min(2).max(80),
    handle: z
      .string()
      .min(3)
      .max(24)
      .regex(/^[a-z0-9_]+$/, 'lowercase letters, digits, underscores'),
    role: z.enum(SELF_SERVE_ROLES).default('student'),
    companyName: z.string().min(2).max(80).optional(),
    universityName: z.string().min(2).max(120).optional(),
    yearOfStudy: z.number().int().min(1).max(10).optional(),
    headline: z.string().max(160).optional()
  })
  .superRefine((v, ctx) => {
    if ((v.role === 'recruiter' || v.role === 'company') && !v.companyName) {
      ctx.addIssue({ path: ['companyName'], code: 'custom', message: 'Required for this role' });
    }
    if (v.role === 'university' && !v.universityName) {
      ctx.addIssue({ path: ['universityName'], code: 'custom', message: 'Required' });
    }
  });

const LoginDto = z.object({ email: z.string().email(), password: z.string() });
const EmailDto = z.object({ email: z.string().email() });
const TokenDto = z.object({ token: z.string().min(8) });
const ResetDto = z.object({ token: z.string().min(8), password: z.string().min(8).max(120) });
const ChangePasswordDto = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(120) });

export const authController = {
  async register(req: Request, res: Response) {
    const data = RegisterDto.parse(req.body);
    const { tokens, user } = await authService.register(data);
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, cookieOpts);
    void awardXp(user.id, 'auth.signup');
    return created(res, { accessToken: tokens.accessToken, user });
  },

  async login(req: Request, res: Response) {
    const { email, password } = LoginDto.parse(req.body);
    const { tokens, user } = await authService.login(email, password);
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, cookieOpts);
    return ok(res, { accessToken: tokens.accessToken, user });
  },

  async refresh(req: Request, res: Response) {
    const token = req.cookies[REFRESH_COOKIE];
    if (!token) throw new HttpError(401, 'NO_REFRESH', 'No refresh token');
    const { accessToken, refreshToken } = await authService.refresh(token);
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts);
    return ok(res, { accessToken });
  },

  async logout(req: Request, res: Response) {
    await authService.logout(req.cookies[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, clearRefreshCookieOpts);
    return ok(res, { ok: true });
  },

  async me(req: Request, res: Response) {
    const user = await UserModel.findById(req.user!.sub).select('-passwordHash -oauth').lean();
    return ok(res, user && { ...user, id: String(user._id) });
  },

  async verifyEmail(req: Request, res: Response) {
    const { token } = TokenDto.parse(req.body);
    const user = await authService.verifyEmail(token);
    return ok(res, user);
  },

  async resendVerification(req: Request, res: Response) {
    const u = await UserModel.findById(req.user!.sub).lean();
    if (!u) throw new HttpError(404, 'NOT_FOUND', 'User');
    if (u.emailVerified) return ok(res, { alreadyVerified: true });
    await authService.sendVerificationEmail(String(u._id), u.email);
    return ok(res, { sent: true });
  },

  async forgotPassword(req: Request, res: Response) {
    const { email } = EmailDto.parse(req.body);
    await authService.requestPasswordReset(email);
    return ok(res, { ok: true }); // no enumeration
  },

  async resetPassword(req: Request, res: Response) {
    const { token, password } = ResetDto.parse(req.body);
    await authService.resetPassword(token, password);
    return ok(res, { ok: true });
  },

  async changePassword(req: Request, res: Response) {
    const { currentPassword, newPassword } = ChangePasswordDto.parse(req.body);
    await authService.changePassword(req.user!.sub, currentPassword, newPassword);
    return ok(res, { ok: true });
  }
};
