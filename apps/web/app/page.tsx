import { LandingPage } from '@/components/landing/LandingPage';
import { DEFAULT_WILAYA, JOBS_SHOWN } from '@/components/landing/landing.data';
import { readJobs, readOverview } from '@/lib/market';

export default async function HomePage() {
  const [overview, jobs] = await Promise.all([readOverview(), readJobs(DEFAULT_WILAYA, JOBS_SHOWN)]);
  return <LandingPage overview={overview} jobs={jobs} />;
}
