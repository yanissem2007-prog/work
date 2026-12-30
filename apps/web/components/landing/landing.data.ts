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
  { id: 'jobs', href: '/jobs' },
  { id: 'feed', href: '/feed' },
  { id: 'communities', href: '/communities' },
  { id: 'ai', href: '/ai' }
] as const;

export type CapabilityId = (typeof CAPABILITIES)[number]['id'];

/**
 * Official wilaya numbers. Every Algerian reads these fluently — they are on
 * licence plates, ID cards and postal addresses — so they carry real meaning
 * here instead of the decorative 01/02/03 counters they replace.
 */
export const WILAYAS: Record<string, string> = {
  '05': 'Batna',
  '06': 'Béjaïa',
  '08': 'Béchar',
  '09': 'Blida',
  '11': 'Tamanrasset',
  '13': 'Tlemcen',
  '16': 'Alger',
  '19': 'Sétif',
  '23': 'Annaba',
  '25': 'Constantine',
  '30': 'Ouargla',
  '31': 'Oran'
};

export interface JobRow {
  id: string;
  company: string;
  /** Official wilaya code — `null` for fully remote roles. */
  wilaya: string | null;
  /** Monthly gross range in DZD. The unit itself is translated. */
  salary: string;
  match: number;
  remote: boolean;
}

export const JOBS: JobRow[] = [
  { id: 'fullstack', company: 'Yassir', wilaya: '16', salary: '130 000 – 190 000', match: 96, remote: false },
  { id: 'data', company: 'Djezzy', wilaya: '16', salary: '120 000 – 170 000', match: 94, remote: false },
  { id: 'design', company: 'Temtem One', wilaya: null, salary: '90 000 – 140 000', match: 92, remote: true },
  { id: 'devops', company: 'Sonatrach', wilaya: '30', salary: '180 000 – 260 000', match: 89, remote: false },
  { id: 'mobile', company: 'Ooredoo Algérie', wilaya: '31', salary: '110 000 – 160 000', match: 87, remote: false }
];

/** The job card floating in the hero mock-up. */
export const HERO_JOB = { company: 'Yassir', wilaya: '16', salary: '130 000 – 190 000', match: 96 };

/** Employers listed on the landing page — real companies hiring in Algeria. */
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

/** Product facts only — no usage figures the demo cannot back up. */
export const METRICS = [
  { id: 'wilayas', v: '58' },
  { id: 'languages', v: '5' },
  { id: 'price', v: '0 DA' },
  { id: 'mentor', v: '24/7' }
];

export const ALGERIA_STATS = [
  { id: 'wilayas', v: '58' },
  { id: 'regions', v: '4' },
  { id: 'languages', v: '5' }
];
