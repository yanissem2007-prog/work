import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';

const SECRET = 'test-access-secret-0123456789';

let auth: typeof import('./auth');
let rbac: typeof import('./rbac');
let error: typeof import('./error');
let notFound: typeof import('./notFound');

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = SECRET;
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/unused';
  [auth, rbac, error, notFound] = await Promise.all([
    import('./auth'),
    import('./rbac'),
    import('./error'),
    import('./notFound')
  ]);
});

function mockRes() {
  const res = { statusCode: 200, body: undefined as unknown } as Response & { body: any };
  res.status = vi.fn((code: number) => {
    res.statusCode = code;
    return res;
  }) as any;
  res.json = vi.fn((b: unknown) => {
    res.body = b;
    return res;
  }) as any;
  return res;
}

const run = (mw: (req: Request, res: Response, next: NextFunction) => void, req: Partial<Request>) => {
  const next = vi.fn();
  mw(req as Request, mockRes(), next);
  return { next, err: next.mock.calls[0]?.[0] as { status?: number; code?: string } | undefined };
};

describe('authRequired', () => {
  it('401s without a bearer header', () => {
    expect(run(auth.authRequired, { headers: {} }).err?.status).toBe(401);
    expect(run(auth.authRequired, { headers: { authorization: 'Basic abc' } }).err?.status).toBe(401);
  });

  it('401s on a token signed with another secret or expired', () => {
    const forged = jwt.sign({ sub: 'u1', role: 'admin' }, 'some-other-secret-value');
    expect(run(auth.authRequired, { headers: { authorization: `Bearer ${forged}` } }).err).toMatchObject({
      status: 401,
      message: 'Invalid token'
    });
    const expired = jwt.sign({ sub: 'u1', role: 'student', exp: Math.floor(Date.now() / 1000) - 10 }, SECRET);
    expect(run(auth.authRequired, { headers: { authorization: `Bearer ${expired}` } }).err?.status).toBe(401);
  });

  it('attaches the claims for a valid token', () => {
    const token = jwt.sign({ sub: 'amine', role: 'student' }, SECRET);
    const req: Partial<Request> = { headers: { authorization: `Bearer ${token}` } };
    const { next } = run(auth.authRequired, req);
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toMatchObject({ sub: 'amine', role: 'student' });
  });
});

describe('requireRole', () => {
  it('lets matching roles through and 403s the rest', () => {
    const mw = auth.requireRole('admin', 'moderator');
    expect(run(mw, { user: { sub: 'x', role: 'moderator' } }).next).toHaveBeenCalledWith();
    expect(run(mw, { user: { sub: 'x', role: 'student' } }).err?.status).toBe(403);
    expect(run(mw, {}).err?.status).toBe(403);
  });
});

describe('rbac', () => {
  it('maps roles to permissions, with admin as wildcard', () => {
    expect(rbac.hasPermission('student', 'job.apply')).toBe(true);
    expect(rbac.hasPermission('student', 'job.create')).toBe(false);
    expect(rbac.hasPermission('company', 'company.manage')).toBe(true);
    expect(rbac.hasPermission('admin', 'anything.at.all')).toBe(true);
  });

  it('requirePermission: 401 anonymous, 403 missing, pass when any permission matches', () => {
    const mw = rbac.requirePermission('job.create', 'company.manage');
    expect(run(mw, {}).err?.status).toBe(401);
    expect(run(mw, { user: { sub: 'x', role: 'student' } }).err).toMatchObject({
      status: 403,
      message: 'Missing permission: job.create | company.manage'
    });
    expect(run(mw, { user: { sub: 'x', role: 'recruiter' } }).next).toHaveBeenCalledWith();
  });
});

describe('errorHandler', () => {
  const handle = (err: unknown) => {
    const res = mockRes();
    error.errorHandler(err, {} as Request, res, vi.fn());
    return res;
  };

  it('turns Zod errors into 400 VALIDATION with issues', () => {
    const parsed = z.object({ n: z.number() }).safeParse({ n: 'x' });
    const res = handle(parsed.error);
    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(res.body.error.issues).toHaveLength(1);
  });

  it('turns a Mongoose cast error into 400', () => {
    const res = handle(new mongoose.Error.CastError('ObjectId', 'nope', '_id'));
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ success: false, data: null, error: { code: 'VALIDATION', message: 'Invalid _id' } });
  });

  it('passes HttpError status and code through', () => {
    const res = handle(new error.HttpError(409, 'CONFLICT', 'Slug taken'));
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toEqual({ code: 'CONFLICT', message: 'Slug taken' });
  });

  it('hides unexpected errors behind a generic 500', () => {
    const res = handle(new Error('connection reset by peer'));
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toEqual({ code: 'INTERNAL', message: 'Internal server error' });
  });
});

describe('notFound', () => {
  it('answers a 404 envelope', () => {
    const res = mockRes();
    notFound.notFound({} as Request, res, vi.fn());
    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ success: false, data: null, error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });
});
