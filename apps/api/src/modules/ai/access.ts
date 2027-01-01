import { ProfileModel } from '../users/profile.model';

export interface AiAccess {
  /** The AI may read the member's profile. */
  readProfile: boolean;
  /** Conversations are kept so that the member finds them again. */
  saveChats: boolean;
}

/** Both are on until the member turns them off. */
export async function aiAccess(userId: string): Promise<AiAccess> {
  const profile = await ProfileModel.findOne({ userId }).select('ai').lean();
  return { readProfile: profile?.ai?.readProfile ?? true, saveChats: profile?.ai?.saveChats ?? true };
}
