import { describe, expect, it } from 'vitest';
import { canonicalSkill, normSkills, skillSpellings } from './skills';

describe('skills', () => {
  it('reads the same skill through spelling, accents and language', () => {
    for (const name of ['JS', 'javascript', ' JavaScript ']) expect(canonicalSkill(name)).toBe('javascript');
    for (const name of ['Comptabilité', 'comptabilite', 'Accounting', 'محاسبة']) {
      expect(canonicalSkill(name)).toBe('accounting');
    }
  });

  it('keeps different skills apart', () => {
    expect(canonicalSkill('React Native')).not.toBe(canonicalSkill('React'));
    expect(canonicalSkill('Java')).not.toBe(canonicalSkill('JavaScript'));
    expect(canonicalSkill('C')).not.toBe(canonicalSkill('C++'));
  });

  it('leaves unknown skills usable', () => {
    expect(canonicalSkill('Soudure  TIG')).toBe('soudure tig');
  });

  it('finds jobs stored under any spelling', () => {
    expect(skillSpellings(['NodeJS'])).toEqual(expect.arrayContaining(['nodejs', 'node.js', 'node']));
    expect(normSkills([' Go ', 'go', ''])).toEqual(['go']);
    expect(normSkills(null)).toEqual([]);
  });
});
