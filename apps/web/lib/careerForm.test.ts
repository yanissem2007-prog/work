import { describe, expect, it } from 'vitest';
import { fromProfile, toProfile, type CareerForm } from './careerForm';

describe('career form', () => {
  it('starts empty and public without a profile', () => {
    expect(fromProfile()).toMatchObject({ experience: [], languages: [], visibility: 'public' });
  });

  it('turns stored dates into months', () => {
    const form = fromProfile({ experience: [{ role: 'Dev', company: 'Yassir', start: '2023-09-01T00:00:00.000Z' }] });
    expect(form.experience[0]).toEqual({ role: 'Dev', company: 'Yassir', start: '2023-09' });
  });

  it('drops blank rows and fields, and treats a missing end as the current job', () => {
    const form: CareerForm = {
      ...fromProfile(),
      experience: [{ role: ' Dev ', start: '2023-09', end: '' }, { company: 'sans poste' }],
      certifications: [{ name: 'TOEIC', year: '2024', url: '' }]
    };
    expect(toProfile(form)).toMatchObject({
      experience: [{ role: 'Dev', company: '', start: '2023-09', current: true }],
      certifications: [{ name: 'TOEIC', year: 2024 }]
    });
  });
});
