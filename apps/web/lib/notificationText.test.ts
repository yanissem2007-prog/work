import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import fr from '@/messages/fr.json';
import { notificationText } from './notificationText';

const t = createTranslator({ locale: 'fr', messages: fr }) as unknown as Parameters<typeof notificationText>[1];
const text = (n: object) => notificationText({ type: 'system', groupCount: 1, ...n }, t);

describe('notificationText', () => {
  it('writes what people did, in the plural when grouped', () => {
    expect(text({ type: 'like' })).toMatchObject({ byActor: true, text: 'a aimé votre publication' });
    expect(text({ type: 'like', groupCount: 3 }).text).toBe('ont aimé votre publication');
    expect(text({ type: 'comment', data: { reply: true } }).text).toBe('a répondu à votre commentaire');
  });

  it('does not name anyone for a status, a level or a badge', () => {
    expect(text({ type: 'application_status', data: { status: 'interview' } })).toMatchObject({
      byActor: false,
      text: 'Votre candidature est passée à l’étape « Entretien »'
    });
    expect(text({ type: 'level_up', data: { level: 4 } }).text).toBe('Niveau 4 atteint');
    expect(text({ type: 'badge_unlocked', body: 'x', data: { badge: 'cv-creator' } }).body).toBe('Premier CV créé.');
  });

  it('keeps the stored title when there is nothing to translate', () => {
    expect(text({ type: 'job_match', title: 'Dev · Oran' }).text).toBe('Dev · Oran');
    expect(text({ type: 'level_up', title: 'Level 2 reached' }).text).toBe('Level 2 reached');
  });
});
