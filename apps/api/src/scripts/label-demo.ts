import { CompanyModel } from '../modules/jobs/company.model';
import { JobModel } from '../modules/jobs/jobs.model';
import { UserModel } from '../modules/auth/auth.model';
import { INVENTED_COMPANIES } from './demo-names';

const DEMO_OWNER = 'yanis@work.app';

/**
 * Repairs a database seeded before demo data was marked: companies of the demo
 * recruiter lose the verified badge, are shown as examples, and no longer carry
 * the name of a real company. Members' own companies are not touched.
 */
export async function labelDemo(): Promise<{ companies: number; renamed: number }> {
  const owner = await UserModel.findOne({ email: DEMO_OWNER }).select('_id').lean();
  if (!owner) return { companies: 0, renamed: 0 };
  const seeded = { ownerId: owner._id };
  let renamed = 0;
  for (const { was, slug, name } of INVENTED_COMPANIES) {
    const company = await CompanyModel.findOne({ ...seeded, slug: was });
    if (!company || (await CompanyModel.exists({ slug }))) continue;
    const before = company.name;
    company.set({ slug, name });
    await company.save();
    // The name is part of what a job can be found by.
    const jobs = await JobModel.find({ companyId: company._id });
    for (const job of jobs) {
      job.description = job.description.replaceAll(before, name);
      await job.save();
    }
    renamed += 1;
  }
  const { modifiedCount } = await CompanyModel.updateMany(seeded, { $set: { demo: true, verified: false } });
  return { companies: modifiedCount, renamed };
}
