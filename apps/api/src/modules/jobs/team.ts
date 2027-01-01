import type { Types } from 'mongoose';
import { CompanyModel } from './company.model';

type Id = Types.ObjectId | string;

/** Everyone who recruits for a company, owner first. */
export const teamOf = (company: { ownerId: Id; members?: Id[] | null }): string[] => [
  String(company.ownerId),
  ...(company.members ?? []).map(String)
];

export const companiesOf = (userId: string) => CompanyModel.find({ $or: [{ ownerId: userId }, { members: userId }] });

/** Filter for the jobs a recruiter may run: their own, and those of their companies. */
export async function managedJobs(userId: string) {
  const companyId = { $in: await companiesOf(userId).distinct('_id') };
  return { $or: [{ recruiterId: userId }, { companyId }] };
}
