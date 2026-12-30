import { describe, expect, it } from 'vitest';
import type { CvSection } from '@work/types';
import { cvToText } from './cvText';

const section = (over: Partial<CvSection>) =>
  ({ id: '1', type: 'summary', visible: true, items: [], ...over }) as CvSection;

describe('cvToText', () => {
  it('lists every visible section with its title', () => {
    const text = cvToText({
      sections: [
        section({ title: 'Profil', content: 'Développeuse web' }),
        section({
          type: 'experience',
          title: 'Expérience',
          items: [{ role: 'Stagiaire', company: 'Yassir', id: 'x' }]
        }),
        section({ type: 'skills', title: 'Compétences', items: [{ name: 'React' }, { name: 'Node.js' }] })
      ]
    });
    expect(text).toBe('Profil\nDéveloppeuse web\n\nExpérience\nStagiaire, Yassir\n\nCompétences\nReact\nNode.js');
  });

  it('leaves out hidden and empty sections', () => {
    const text = cvToText({
      sections: [section({ title: 'Caché', content: 'secret', visible: false }), section({ title: 'Vide' })]
    });
    expect(text).toBe('');
  });
});
