import { describe, expect, it } from 'vitest';
import type { CvSection } from '@work/types';
import { retitle, sectionTitles } from './cvLanguage';

const section = (title: string | undefined, type: CvSection['type'] = 'skills') =>
  ({ id: title ?? 'x', type, title, visible: true, items: [] }) as CvSection;

describe('retitle', () => {
  it('translates untouched headings and keeps the member’s own', async () => {
    const all = await sectionTitles();
    const before = [section(all.fr.skills), section(undefined, 'experience'), section('Mes outils')];
    expect(retitle(before, all, 'ar').map((s) => s.title)).toEqual([all.ar.skills, all.ar.experience, 'Mes outils']);
  });
});
