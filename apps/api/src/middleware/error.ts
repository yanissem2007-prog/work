import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { logger } from '../config/logger';
import { captureError } from '../config/sentry';

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      data: null,
      error: { code: 'VALIDATION', message: 'Invalid input', issues: err.issues }
    });
  }
  // A malformed id in the URL or body (e.g. /jobs/not-an-id) is a client
  // error, not a server crash.
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      success: false,
      data: null,
      error: { code: 'VALIDATION', message: `Invalid ${err.path}` }
    });
  }
  // Two identical requests racing past an "already exists" check: the unique
  // index is what decides, and losing to it is a conflict, not a crash.
  if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
    return res.status(409).json({
      success: false,
      data: null,
      error: { code: 'CONFLICT', message: 'Already exists' }
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      success: false,
      data: null,
      error: { code: err.code, message: err.message }
    });
  }
  // Only unexpected failures reach here — Zod/HttpError above are normal
  // business outcomes and must not pollute Sentry.
  logger.error(err);
  captureError(err);
  res.status(500).json({
    success: false,
    data: null,
    error: { code: 'INTERNAL', message: 'Internal server error' }
  });
};
