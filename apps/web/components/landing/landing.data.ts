/**
 * Landing-page data that does not change with the language. Names in the
 * product previews are invented, and the page labels them as examples; the
 * openings listed further down come from the API.
 */

/** Where the main menu and the footer lead. Labels are in `site.links`. */
export const MAIN_LINKS = [
  { id: 'jobs', href: '/jobs' },
  { id: 'network', href: '/feed' },
  { id: 'communities', href: '/communities' },
  { id: 'ai', href: '/ai' },
  { id: 'cv', href: '/cv-builder' },
  { id: 'about', href: '/about' }
] as const;

export const FOOTER_LINKS = {
  product: MAIN_LINKS.filter((l) => l.id !== 'about'),
  audience: [
    { id: 'students', href: '/register?role=student' },
    { id: 'recruiters', href: '/register?role=recruiter' },
    { id: 'companies', href: '/register?role=company' },
    { id: 'universities', href: '/register?role=university' }
  ],
  company: [
    { id: 'about', href: '/about' },
    { id: 'help', href: '/help' },
    { id: 'source', href: 'https://github.com/yanissem2007-prog/work' }
  ],
  legal: [
    { id: 'privacy', href: '/privacy' },
    { id: 'terms', href: '/terms' },
    { id: 'security', href: '/security' }
  ]
} as const;

/** Milestones along the career line of the hero, in a 0–100 box. */
export const MILESTONES = [
  { id: 'studies', x: 4, y: 58 },
  { id: 'internship', x: 30, y: 84 },
  { id: 'firstJob', x: 56, y: 44 },
  { id: 'next', x: 92, y: 10 }
] as const;

/** Example job used in the previews. Salary in dinars per month. */
export const EXAMPLE_JOB = {
  company: 'Atelier Numidia',
  wilaya: '16',
  salaryMin: 90_000,
  salaryMax: 130_000,
  skills: ['React', 'TypeScript', 'Figma']
};

export const AUDIENCES = ['students', 'graduates', 'recruiters', 'companies', 'universities', 'freelancers'] as const;

export const COMMUNITY_TOPICS = [
  'computerScience',
  'business',
  'marketing',
  'engineering',
  'languages',
  'entrepreneurship',
  'universities',
  'freelancing',
  'design'
] as const;
