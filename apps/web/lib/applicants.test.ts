import { describe, expect, it } from 'vitest';
import type { Application } from '@work/types';
import { NO_APPLICANT_FILTER, filterApplicants } from './applicants';

const app = (name: string, match: number, extra: Partial<Application> = {}) =>
  ({
    _id: name,
    status: 'submitted',
    applicant: { name, handle: name, skills: ['Comptabilité'] },
    fit: { match, matchedSkills: [], missingSkills: [] },
    ...extra
  }) as Application;

const apps = [app('Amine', 40), app('Zoé', 90, { shortlisted: true }), app('Rania', 70, { status: 'interview' })];
const names = (f: object) => filterApplicants(apps, { ...NO_APPLICANT_FILTER, ...f }).map((a) => a._id);

describe('filterApplicants', () => {
  it('keeps the order received, or puts the best fit first', () => {
    expect(names({})).toEqual(['Amine', 'Zoé', 'Rania']);
    expect(names({ sort: 'fit' })).toEqual(['Zoé', 'Rania', 'Amine']);
  });

  it('filters by stage, shortlist and words, whatever the accents', () => {
    expect(names({ status: 'interview' })).toEqual(['Rania']);
    expect(names({ shortlisted: true })).toEqual(['Zoé']);
    expect(names({ text: 'zoe' })).toEqual(['Zoé']);
    expect(names({ text: 'comptabilite' })).toHaveLength(3);
  });
});
