/**
 * Locale-independent landing data.
 *
 * Company names, salary bands, match scores and links are identical in every
 * language, so they live here instead of being copy-pasted into five message
 * files. Everything the reader sees translated (job titles, city labels, copy)
 * lives in `messages/<locale>.json`, keyed by the `id` fields below.
 *
 * Salary bands are monthly gross in Algerian dinar and reflect the local
 * market — deliberately not US pay scales.
 */

export const CAPABILITIES = [
  { id: 'jobs', n: '01', href: '/jobs' },
  { id: 'feed', n: '02', href: '/feed' },
  { id: 'communities', n: '03', href: '/communities' },
  { id: 'ai', n: '04', href: '/ai' }
] as const;

export type CapabilityId = (typeof CAPABILITIES)[number]['id'];

export interface JobRow {
  id: string;
  company: string;
  /** Monthly gross range in DZD. The unit itself is translated. */
  salary: string;
  match: number;
  remote: boolean;
}

export const JOBS: JobRow[] = [
  { id: 'fullstack', company: 'Yassir', salary: '130 000 – 190 000', match: 96, remote: false },
  { id: 'data', company: 'Djezzy', salary: '120 000 – 170 000', match: 94, remote: false },
  { id: 'design', company: 'Temtem One', salary: '90 000 – 140 000', match: 92, remote: true },
  { id: 'devops', company: 'Sonatrach', salary: '180 000 – 260 000', match: 89, remote: false },
  { id: 'mobile', company: 'Ooredoo Algérie', salary: '110 000 – 160 000', match: 87, remote: false }
];

/** The job card floating in the hero mock-up. */
export const HERO_JOB = { company: 'Yassir', salary: '130 000 – 190 000', match: 96 };

/** Employers scrolled in the marquee — real companies hiring in Algeria. */
export const COMPANIES = [
  'Yassir',
  'Djezzy',
  'Sonatrach',
  'Ooredoo Algérie',
  'Cevital',
  'Condor Electronics',
  'Algérie Télécom',
  'Mobilis',
  'Ouedkniss',
  'Chargily',
  'Air Algérie',
  'Sonelgaz',
  'Biopharm',
  'Temtem One'
];

export const METRICS = [
  { id: 'roles', v: '3 400+' },
  { id: 'companies', v: '850+' },
  { id: 'wilayas', v: '58' },
  { id: 'mentor', v: '24/7' }
];

export const ALGERIA_STATS = [
  { id: 'wilayas', v: '58' },
  { id: 'hubs', v: '9+' },
  { id: 'languages', v: '100%' }
];
