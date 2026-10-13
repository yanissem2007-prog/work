import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { logger } from '../config/logger';
import { runSeed } from './seed';

/** `npm run seed` — add `--reset` to wipe the demo collections first. */
connectDB()
  .then(() => runSeed({ reset: process.argv.includes('--reset') }))
  .then(() => mongoose.disconnect())
  .then(() => process.exit(0))
  .catch((e) => {
    logger.error(e);
    process.exit(1);
  });
