import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { logger } from '../config/logger';
import { labelDemo } from './label-demo';

/** `npm run demo:label`: marks the companies of an older seed as examples. Safe to run twice. */
connectDB()
  .then(labelDemo)
  .then((result) => logger.info(result, 'demo companies labelled'))
  .then(() => mongoose.disconnect())
  .then(() => process.exit(0))
  .catch((e) => {
    logger.error(e);
    process.exit(1);
  });
