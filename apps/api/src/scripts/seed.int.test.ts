import { describe, expect, it } from 'vitest';
import { useTestApp } from '../test/harness';
import { CompanyModel } from '../modules/jobs/company.model';
import { runSeed } from './seed';
import { labelDemo } from './label-demo';

const h = useTestApp();

describe('demo data', () => {
  it('is marked as an example, never verified, and an older seed is repaired', async () => {
    await runSeed();
    const total = await CompanyModel.countDocuments();
    expect(await CompanyModel.countDocuments({ demo: true, verified: false })).toBe(total);

    // As the earlier seed left it, next to a member's real company.
    const member = await h.user('seed1');
    await CompanyModel.create({ slug: 'mine', name: 'Mine', ownerId: member.id, verified: true });
    await CompanyModel.updateOne({ slug: 'rihla' }, { $set: { slug: 'yassir', name: 'Yassir', verified: true } });

    expect((await labelDemo()).renamed).toBe(1);
    expect(await CompanyModel.exists({ slug: 'yassir' })).toBeNull();
    expect(await CompanyModel.findOne({ slug: 'rihla' }).lean()).toMatchObject({ demo: true, verified: false });
    expect(await CompanyModel.findOne({ slug: 'mine' }).lean()).toMatchObject({ verified: true });
    expect((await labelDemo()).renamed).toBe(0);
  });
});
