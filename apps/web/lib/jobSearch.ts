import type { ExperienceLevel, JobType } from '@work/types';
import { isWilayaCode } from './wilayas';

export type JobSort = 'recent' | 'salary';

export interface Filters {
  q: string;
  type: JobType[];
  experience: ExperienceLevel[];
  remote: boolean;
  region: string[];
  skills: string[];
  salaryMin?: number;
  wilaya?: string;
  /** Kilometres around `wilaya`; 0 keeps to the wilaya itself. */
  radius: number;
  sort: JobSort;
}

export const NO_FILTERS: Filters = {
  q: '',
  type: [],
  experience: [],
  remote: false,
  region: [],
  skills: [],
  radius: 0,
  sort: 'recent'
};

export const RADII = [0, 50, 100, 200] as const;

const list = <T extends string>(value: string | null) => (value ? value.split(',').filter(Boolean) : []) as T[];
const positive = (value: string | null) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** The address bar holds the search, so it can be shared, bookmarked and undone with Back. */
export function filtersFromUrl(params: URLSearchParams): Filters {
  const wilaya = params.get('wilaya') ?? '';
  return {
    q: params.get('q') ?? '',
    type: list(params.get('type')),
    experience: list(params.get('experience')),
    remote: params.get('remote') === 'true',
    region: list(params.get('region')),
    skills: list(params.get('skills')),
    salaryMin: positive(params.get('salaryMin')),
    wilaya: isWilayaCode(wilaya) ? wilaya : undefined,
    radius: positive(params.get('radius')) ?? 0,
    sort: params.get('sort') === 'salary' ? 'salary' : 'recent'
  };
}

/** Query string for the page and the API alike. Defaults are left out to keep links short. */
export function filtersToParams(f: Filters): Record<string, string> {
  const entries: Array<[string, string | number | undefined | false]> = [
    ['q', f.q.trim()],
    ['type', f.type.join(',')],
    ['experience', f.experience.join(',')],
    ['remote', f.remote && 'true'],
    ['region', f.region.join(',')],
    ['skills', f.skills.join(',')],
    ['salaryMin', f.salaryMin],
    ['wilaya', f.wilaya],
    ['radius', f.wilaya && f.radius],
    ['sort', f.sort !== 'recent' && f.sort]
  ];
  return Object.fromEntries(entries.filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
}

export const countActive = (f: Filters): number =>
  f.type.length + f.experience.length + f.region.length + f.skills.length + Number(f.remote) + Number(!!f.salaryMin);
