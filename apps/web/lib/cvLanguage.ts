import type { Cv, CvSection } from '@work/types';
import { LOCALES } from '@/i18n/config';

type Language = NonNullable<Cv['language']>;
type Titles = Record<CvSection['type'], string>;

/** Headings the member never changed follow the CV's language; their own words stay. */
export function retitle(sections: CvSection[], all: Record<Language, Titles>, language: Language): CvSection[] {
  const isDefault = (s: CvSection) => !s.title || Object.values(all).some((titles) => titles[s.type] === s.title);
  return sections.map((s) => (isDefault(s) ? { ...s, title: all[language][s.type] } : s));
}

export async function sectionTitles(): Promise<Record<Language, Titles>> {
  const files = await Promise.all(LOCALES.map((l) => import(`@/messages/${l}.json`)));
  return Object.fromEntries(LOCALES.map((l, i) => [l, files[i].default.cv.sectionTypes])) as Record<Language, Titles>;
}
