import type { Profile } from '@work/types';

export type Row = Record<string, string>;
export type ListKey = 'experience' | 'education' | 'portfolio' | 'languages' | 'certifications';
export type CareerForm = Record<ListKey, Row[]> & { visibility: 'public' | 'members' };

interface ListSpec {
  /** A row without this is considered blank and not saved. */
  required: string;
  empty: Row;
  fields: { key: string; type: 'text' | 'month' | 'url' | 'number' | 'textarea' | 'level' }[];
}

export const LISTS: Record<ListKey, ListSpec> = {
  experience: {
    required: 'role',
    empty: {},
    fields: [
      { key: 'role', type: 'text' },
      { key: 'company', type: 'text' },
      { key: 'start', type: 'month' },
      { key: 'end', type: 'month' },
      { key: 'location', type: 'text' },
      { key: 'description', type: 'textarea' }
    ]
  },
  education: {
    required: 'school',
    empty: {},
    fields: [
      { key: 'school', type: 'text' },
      { key: 'degree', type: 'text' },
      { key: 'field', type: 'text' },
      { key: 'start', type: 'month' },
      { key: 'end', type: 'month' }
    ]
  },
  portfolio: {
    required: 'title',
    empty: {},
    fields: [
      { key: 'title', type: 'text' },
      { key: 'url', type: 'url' },
      { key: 'description', type: 'textarea' }
    ]
  },
  languages: {
    required: 'name',
    empty: { level: 'intermediate' },
    fields: [
      { key: 'name', type: 'text' },
      { key: 'level', type: 'level' }
    ]
  },
  certifications: {
    required: 'name',
    empty: {},
    fields: [
      { key: 'name', type: 'text' },
      { key: 'issuer', type: 'text' },
      { key: 'year', type: 'number' },
      { key: 'url', type: 'url' }
    ]
  }
};

const KEYS = Object.keys(LISTS) as ListKey[];

/** Stored profile to text inputs. Dates become YYYY-MM, what a month field expects. */
export function fromProfile(profile?: Profile): CareerForm {
  const rows = (key: ListKey): Row[] =>
    (profile?.[key] ?? []).map((item) => {
      const values = item as Record<string, unknown>;
      return Object.fromEntries(
        LISTS[key].fields
          .filter((f) => values[f.key] !== undefined && values[f.key] !== null)
          .map((f) => [f.key, f.type === 'month' ? String(values[f.key]).slice(0, 7) : String(values[f.key])])
      );
    });
  return {
    ...(Object.fromEntries(KEYS.map((k) => [k, rows(k)])) as Record<ListKey, Row[]>),
    visibility: profile?.visibility ?? 'public'
  };
}

/** Text inputs to what the API expects: blank rows dropped, blank fields left out. */
export function toProfile(form: CareerForm): Profile {
  const list = (key: ListKey) =>
    form[key]
      .filter((row) => row[LISTS[key].required]?.trim())
      .map((row) => {
        const filled = Object.entries(row)
          .map(([k, v]) => [k, v.trim()] as const)
          .filter(([, v]) => v);
        const values: Record<string, unknown> = Object.fromEntries(filled);
        if (values.year) values.year = Number(values.year);
        if (key === 'experience') return { company: '', ...values, current: !!values.start && !values.end };
        return values;
      });
  return { ...Object.fromEntries(KEYS.map((k) => [k, list(k)])), visibility: form.visibility } as Profile;
}
