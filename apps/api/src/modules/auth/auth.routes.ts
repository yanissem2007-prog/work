import { Router, type Response } from 'express';
import { authController } from './auth.controller';
import { authRequired } from '../../middleware/auth';
import { accountKey, limitPerMinute } from '../../middleware/rateLimit';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { initOAuth } from './auth.oauth';
import { authService } from './auth.service';
import { env } from '../../config/env';
import { otpRouter } from '../otp/otp.routes';
import { REFRESH_COOKIE, refreshCookieOpts } from '../../config/cookies';

// Guessing a password is limited per account; creating accounts, per address,
// loosely enough for a classroom signing up together.
const perAccount = limitPerMinute(5, accountKey);
const tight = limitPerMinute(20);
const normal = limitPerMinute(60);

export const authRouter = Router();
const passport = initOAuth();

// 2FA / OTP login mounted under /auth/otp/...
authRouter.use('/otp', otpRouter);

authRouter.post('/register', tight, asyncHandler(authController.register));
authRouter.post('/login', perAccount, asyncHandler(authController.login));
authRouter.post('/refresh', normal, asyncHandler(authController.refresh));
authRouter.post('/logout', normal, asyncHandler(authController.logout));
authRouter.get('/me', authRequired, asyncHandler(authController.me));

authRouter.post('/verify-email', tight, asyncHandler(authController.verifyEmail));
authRouter.post('/resend-verification', authRequired, tight, asyncHandler(authController.resendVerification));

authRouter.post('/forgot-password', perAccount, asyncHandler(authController.forgotPassword));
authRouter.post('/reset-password', perAccount, asyncHandler(authController.resetPassword));
authRouter.post('/change-password', authRequired, tight, asyncHandler(authController.changePassword));

// ─── OAuth ───
/** Which social sign-ins are configured, so the site only offers those. */
authRouter.get('/providers', (_req, res) =>
  ok(res, { google: !!env.GOOGLE_CLIENT_ID, github: !!env.GITHUB_CLIENT_ID })
);

interface OAuthUser {
  id: string;
  role: string;
}

const isOAuthUser = (u: unknown): u is OAuthUser =>
  typeof u === 'object' &&
  u !== null &&
  typeof (u as Partial<OAuthUser>).id === 'string' &&
  typeof (u as Partial<OAuthUser>).role === 'string';

const oauthRedirect = async (res: Response, user: unknown) => {
  if (!isOAuthUser(user)) throw new Error('OAuth callback reached without an authenticated user');
  const { accessToken, refreshToken } = await authService.issueTokens(user.id, user.role);
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOpts);
  const target = `${env.CORS_ORIGIN.split(',')[0]}/oauth/callback#token=${accessToken}`;
  res.redirect(target);
};

if (env.GOOGLE_CLIENT_ID) {
  authRouter.get('/oauth/google', passport.authenticate('google', { session: false, scope: ['profile', 'email'] }));
  authRouter.get(
    '/oauth/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: '/login?oauth=failed' }),
    asyncHandler(async (req, res) => oauthRedirect(res, req.user))
  );
}

if (env.GITHUB_CLIENT_ID) {
  authRouter.get('/oauth/github', passport.authenticate('github', { session: false, scope: ['user:email'] }));
  authRouter.get(
    '/oauth/github/callback',
    passport.authenticate('github', { session: false, failureRedirect: '/login?oauth=failed' }),
    asyncHandler(async (req, res) => oauthRedirect(res, req.user))
  );
}
