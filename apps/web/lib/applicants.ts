import type { Application, ApplicationStatus } from '@work/types';

export interface ApplicantFilter {
  status: ApplicationStatus | '';
  shortlisted: boolean;
  /** Matches a name, a headline, a place or a skill. */
  text: string;
  sort: 'fit' | 'recent';
}

export const NO_APPLICANT_FILTER: ApplicantFilter = { status: '', shortlisted: false, text: '', sort: 'recent' };

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filterApplicants(apps: Application[], f: ApplicantFilter): Application[] {
  const text = fold(f.text.trim());
  const kept = apps.filter((a) => {
    if (f.status && a.status !== f.status) return false;
    if (f.shortlisted && !a.shortlisted) return false;
    const { name, headline, location, skills = [] } = a.applicant ?? {};
    return !text || fold([name, headline, location, ...skills].filter(Boolean).join(' ')).includes(text);
  });
  if (f.sort === 'recent') return kept;
  return [...kept].sort((a, b) => (b.fit?.match ?? 0) - (a.fit?.match ?? 0));
}
