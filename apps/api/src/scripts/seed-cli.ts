import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { runSeed } from './seed';
import { seedOptions } from './seed-guard';

/** `npm run seed`: `--reset` wipes the demo collections first, `--remote` allows an online database. */
async function main() {
  const options = seedOptions({
    uri: env.MONGODB_URI,
    reset: process.argv.includes('--reset'),
    remote: process.argv.includes('--remote'),
    password: process.env.SEED_PASSWORD
  });
  await connectDB();
  await runSeed(options);
  await mongoose.disconnect();
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    logger.error(e);
    process.exit(1);
  });
