import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import ar from '@/messages/ar.json';
import es from '@/messages/es.json';
import de from '@/messages/de.json';
import { AUDIENCES, COMMUNITY_TOPICS, EXAMPLE_JOB, FOOTER_LINKS, MAIN_LINKS, MILESTONES } from './landing.data';

const all = { en, fr, ar, es, de };

/** Every path to a text, e.g. "landing.hero.title". */
const paths = (value: unknown, prefix = ''): string[] =>
  typeof value === 'object' && value !== null
    ? Object.entries(value).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k))
    : [prefix];

describe('landing page', () => {
  it('has a label for every link, audience, topic and milestone', () => {
    for (const { site, landing } of Object.values(all)) {
      const links = site.links as Record<string, string>;
      for (const l of [...MAIN_LINKS, ...Object.values(FOOTER_LINKS).flat()]) expect(links[l.id]).toBeTruthy();
      for (const a of AUDIENCES) expect(landing.audience.items[a]).toBeTruthy();
      for (const t of COMMUNITY_TOPICS) expect(landing.communities.topics[t]).toBeTruthy();
      for (const m of MILESTONES) expect(landing.hero.milestones[m.id]).toBeTruthy();
    }
  });

  it('has no placeholder link', () => {
    for (const l of [...MAIN_LINKS, ...Object.values(FOOTER_LINKS).flat()]) expect(l.href).toMatch(/^(\/\w|https:)/);
  });

  it('shows a coherent example salary', () => {
    expect(EXAMPLE_JOB.salaryMin).toBeLessThan(EXAMPLE_JOB.salaryMax);
  });
});

it('ships the same texts in all five languages', () => {
  const reference = paths(en).sort();
  for (const [locale, messages] of Object.entries(all)) {
    expect({ locale, paths: paths(messages).sort() }).toEqual({ locale, paths: reference });
  }
});
