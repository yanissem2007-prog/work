'use client';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { GripVertical, EyeOff, Eye, Trash2, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { CvSection } from '@work/types';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { PhotoField } from './PhotoField';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type CvItemFields = {
  company?: string;
  role?: string;
  start?: string;
  end?: string;
  current?: boolean;
  description?: string;
  school?: string;
  degree?: string;
  field?: string;
  title?: string;
  url?: string;
  label?: string;
  name?: string;
  level?: string;
  issuer?: string;
  year?: string;
};

type PersonalItem = {
  name?: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  website?: string;
  photo?: string;
};

const LANGUAGE_LEVELS = ['basic', 'intermediate', 'fluent', 'native'] as const;

type SkillItem = string | { name?: string };

const itemFields = (section: CvSection) => (section.items ?? []) as CvItemFields[];

interface Props {
  section: CvSection;
  onChange: (next: CvSection) => void;
  onRemove: () => void;
  dragHandle?: React.ReactNode;
}

export function SectionEditor({ section, onChange, onRemove, dragHandle }: Props) {
  const t = useTranslations('cv.sectionEditor');
  const ts = useTranslations('cv.sectionTypes');
  const tst = useTranslations('studio');
  const tp = useTranslations('profile');
  const locale = useLocale();
  const [open, setOpen] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);

  function patchItem(i: number, p: Record<string, unknown>) {
    const items = [...(section.items ?? [])];
    items[i] = { ...items[i], ...p };
    onChange({ ...section, items });
  }
  function addItem(initial: Record<string, unknown>) {
    onChange({ ...section, items: [...(section.items ?? []), initial] });
  }
  function removeItem(i: number) {
    onChange({ ...section, items: (section.items ?? []).filter((_, idx) => idx !== i) });
  }

  async function aiSuggest(
    kind: 'summary' | 'experience-bullet' | 'skills-suggest',
    payload?: Record<string, unknown>,
    target?: { itemIndex: number; field: string }
  ) {
    setAiBusy(true);
    try {
      const { data } = await api.post('/cv/ai/suggest', { kind, context: payload ?? {}, language: locale });
      const value = data.data.suggestion as string;
      if (kind === 'summary') onChange({ ...section, content: value });
      else if (kind === 'skills-suggest') {
        const skills = value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        onChange({ ...section, items: skills.map((name) => ({ name })) });
      } else if (target) patchItem(target.itemIndex, { [target.field]: value });
    } catch (e) {
      toast.error(isAxiosError(e) && e.response?.status === 503 ? tst('unavailable') : t('aiFailed'));
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <motion.div
      layout
      className={cn('panel rounded-2xl border border-border transition', !section.visible && 'opacity-60')}
    >
      <header className="flex items-center gap-2 p-3 border-b border-border">
        {dragHandle ?? (
          <span className="cursor-grab text-muted hover:text-fg p-1">
            <GripVertical size={14} />
          </span>
        )}
        <input
          value={section.title ?? ''}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
          aria-label={t('sectionTitle')}
          className="flex-1 bg-transparent text-sm font-medium outline-none"
        />
        <Badge variant="soft" className="capitalize">
          {ts(section.type)}
        </Badge>
        <button
          onClick={() => onChange({ ...section, visible: !section.visible })}
          className="p-1.5 text-muted hover:text-fg rounded-lg hover:bg-surface"
          aria-label={t('toggleVisibility')}
        >
          {section.visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <button
          onClick={() => setOpen((v) => !v)}
          className="p-1.5 text-muted hover:text-fg rounded-lg hover:bg-surface text-2xs"
          aria-label={open ? t('collapse') : t('expand')}
        >
          {open ? '−' : '+'}
        </button>
        <button
          onClick={onRemove}
          className="p-1.5 text-muted hover:text-danger rounded-lg hover:bg-surface"
          aria-label={t('removeSection')}
        >
          <Trash2 size={14} />
        </button>
      </header>

      {open && (
        <div className="p-4 space-y-3">
          {section.type === 'personal' && (
            <PersonalFields
              items={(section.items?.[0] ?? {}) as PersonalItem}
              onChange={(p) => onChange({ ...section, items: [{ ...(section.items?.[0] ?? {}), ...p }] })}
            />
          )}

          {section.type === 'summary' && (
            <>
              <Textarea
                value={section.content ?? ''}
                onChange={(e) => onChange({ ...section, content: e.target.value })}
                placeholder={t('summaryPlaceholder')}
                className="min-h-24"
              />
              <Button
                size="xs"
                variant="panel"
                loading={aiBusy}
                onClick={() => aiSuggest('summary', { current: section.content ?? '' })}
              >
                <Sparkles size={11} /> {t('aiRewrite')}
              </Button>
            </>
          )}

          {section.type === 'experience' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="space-y-2 p-3 border border-border rounded-xl">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <Input
                      variant="panel"
                      size="sm"
                      placeholder={t('company')}
                      value={it.company ?? ''}
                      onChange={(e) => patchItem(i, { company: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      placeholder={t('role')}
                      value={it.role ?? ''}
                      onChange={(e) => patchItem(i, { role: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      type="month"
                      placeholder={t('start')}
                      value={it.start ?? ''}
                      onChange={(e) => patchItem(i, { start: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      type="month"
                      placeholder={t('end')}
                      value={it.end ?? ''}
                      onChange={(e) => patchItem(i, { end: e.target.value })}
                      disabled={!!it.current}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={!!it.current}
                      onChange={(e) => patchItem(i, { current: e.target.checked })}
                    />
                    {t('currentlyWorking')}
                  </label>
                  <Textarea
                    value={it.description ?? ''}
                    onChange={(e) => patchItem(i, { description: e.target.value })}
                    placeholder={t('experiencePlaceholder')}
                    className="min-h-16"
                  />
                  <div className="flex justify-between">
                    <Button
                      size="xs"
                      variant="panel"
                      loading={aiBusy}
                      onClick={() =>
                        aiSuggest(
                          'experience-bullet',
                          { role: it.role, company: it.company, notes: it.description },
                          { itemIndex: i, field: 'description' }
                        )
                      }
                    >
                      <Sparkles size={11} /> {t('aiBullets')}
                    </Button>
                    <button className="text-2xs text-muted hover:text-danger" onClick={() => removeItem(i)}>
                      {t('remove')}
                    </button>
                  </div>
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ company: '', role: '', start: '', end: '' })}>
                <Plus size={12} /> {t('addExperience')}
              </Button>
            </>
          )}

          {section.type === 'education' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="space-y-2 p-3 border border-border rounded-xl">
                  <Input
                    variant="panel"
                    size="sm"
                    placeholder={t('school')}
                    value={it.school ?? ''}
                    onChange={(e) => patchItem(i, { school: e.target.value })}
                  />
                  <div className="grid sm:grid-cols-2 gap-2">
                    <Input
                      variant="panel"
                      size="sm"
                      placeholder={t('degree')}
                      value={it.degree ?? ''}
                      onChange={(e) => patchItem(i, { degree: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      placeholder={t('field')}
                      value={it.field ?? ''}
                      onChange={(e) => patchItem(i, { field: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      type="month"
                      placeholder={t('start')}
                      value={it.start ?? ''}
                      onChange={(e) => patchItem(i, { start: e.target.value })}
                    />
                    <Input
                      variant="panel"
                      size="sm"
                      type="month"
                      placeholder={t('end')}
                      value={it.end ?? ''}
                      onChange={(e) => patchItem(i, { end: e.target.value })}
                    />
                  </div>
                  <button className="text-2xs text-muted hover:text-danger" onClick={() => removeItem(i)}>
                    {t('remove')}
                  </button>
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ school: '', degree: '', field: '' })}>
                <Plus size={12} /> {t('addEducation')}
              </Button>
            </>
          )}

          {section.type === 'skills' && (
            <SkillEditor
              items={(section.items as SkillItem[] | undefined) ?? []}
              onChange={(items) => onChange({ ...section, items: items as CvSection['items'] })}
              onAi={() => aiSuggest('skills-suggest', { current: section.items })}
              aiBusy={aiBusy}
            />
          )}

          {section.type === 'projects' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="space-y-2 p-3 border border-border rounded-xl">
                  <Input
                    variant="panel"
                    size="sm"
                    placeholder={t('projectTitle')}
                    value={it.title ?? ''}
                    onChange={(e) => patchItem(i, { title: e.target.value })}
                  />
                  <Input
                    variant="panel"
                    size="sm"
                    placeholder={t('urlOptional')}
                    value={it.url ?? ''}
                    onChange={(e) => patchItem(i, { url: e.target.value })}
                  />
                  <Textarea
                    value={it.description ?? ''}
                    onChange={(e) => patchItem(i, { description: e.target.value })}
                    placeholder={t('projectPlaceholder')}
                    className="min-h-16"
                  />
                  <button className="text-2xs text-muted hover:text-danger" onClick={() => removeItem(i)}>
                    {t('remove')}
                  </button>
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ title: '' })}>
                <Plus size={12} /> {t('addProject')}
              </Button>
            </>
          )}

          {section.type === 'languages' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <Input
                    size="sm"
                    placeholder={t('language')}
                    value={it.name ?? ''}
                    onChange={(e) => patchItem(i, { name: e.target.value })}
                  />
                  <Select
                    className="h-9"
                    aria-label={t('languageLevel')}
                    value={it.level ?? 'intermediate'}
                    onChange={(e) => patchItem(i, { level: e.target.value })}
                  >
                    {LANGUAGE_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {tp(`levels.${l}`)}
                      </option>
                    ))}
                  </Select>
                  <RemoveButton label={t('remove')} onClick={() => removeItem(i)} />
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ name: '', level: 'intermediate' })}>
                <Plus size={12} /> {t('addLanguage')}
              </Button>
            </>
          )}

          {section.type === 'certifications' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_5rem_auto] items-center gap-2">
                  <Input
                    size="sm"
                    placeholder={t('certification')}
                    value={it.name ?? ''}
                    onChange={(e) => patchItem(i, { name: e.target.value })}
                  />
                  <Input
                    size="sm"
                    placeholder={t('issuer')}
                    value={it.issuer ?? ''}
                    onChange={(e) => patchItem(i, { issuer: e.target.value })}
                  />
                  <Input
                    size="sm"
                    inputMode="numeric"
                    placeholder={t('year')}
                    value={it.year ?? ''}
                    onChange={(e) => patchItem(i, { year: e.target.value })}
                  />
                  <RemoveButton label={t('remove')} onClick={() => removeItem(i)} />
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ name: '', issuer: '', year: '' })}>
                <Plus size={12} /> {t('addCertification')}
              </Button>
            </>
          )}

          {section.type === 'links' && (
            <>
              {itemFields(section).map((it, i) => (
                <div key={i} className="grid grid-cols-[120px_1fr_auto] gap-2 items-center">
                  <Input
                    variant="panel"
                    size="sm"
                    placeholder={t('label')}
                    value={it.label ?? ''}
                    onChange={(e) => patchItem(i, { label: e.target.value })}
                  />
                  <Input
                    variant="panel"
                    size="sm"
                    placeholder={t('url')}
                    value={it.url ?? ''}
                    onChange={(e) => patchItem(i, { url: e.target.value })}
                  />
                  <RemoveButton label={t('remove')} onClick={() => removeItem(i)} />
                </div>
              ))}
              <Button size="sm" variant="panel" onClick={() => addItem({ label: '', url: '' })}>
                <Plus size={12} /> {t('addLink')}
              </Button>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="p-1.5 text-muted hover:text-danger" onClick={onClick} aria-label={label}>
      <Trash2 size={14} />
    </button>
  );
}

function PersonalFields({ items, onChange }: { items: PersonalItem; onChange: (p: Record<string, unknown>) => void }) {
  const t = useTranslations('cv.sectionEditor');
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      <PhotoField value={items.photo} onChange={(photo) => onChange({ photo })} />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('fullName')}
        value={items.name ?? ''}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('headline')}
        value={items.headline ?? ''}
        onChange={(e) => onChange({ headline: e.target.value })}
      />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('email')}
        type="email"
        value={items.email ?? ''}
        onChange={(e) => onChange({ email: e.target.value })}
      />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('phone')}
        value={items.phone ?? ''}
        onChange={(e) => onChange({ phone: e.target.value })}
      />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('location')}
        value={items.location ?? ''}
        onChange={(e) => onChange({ location: e.target.value })}
      />
      <Input
        variant="panel"
        size="sm"
        placeholder={t('website')}
        value={items.website ?? ''}
        onChange={(e) => onChange({ website: e.target.value })}
      />
    </div>
  );
}

function SkillEditor({
  items,
  onChange,
  onAi,
  aiBusy
}: {
  items: SkillItem[];
  onChange: (items: SkillItem[]) => void;
  onAi: () => void;
  aiBusy: boolean;
}) {
  const t = useTranslations('cv.sectionEditor');
  const [v, setV] = useState('');
  function add() {
    const name = v.trim();
    if (!name) return;
    if (items.some((x) => (typeof x === 'string' ? x : x.name) === name)) return;
    onChange([...items, { name }]);
    setV('');
  }
  return (
    <>
      <Input
        variant="panel"
        size="sm"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        placeholder={t('skillPlaceholder')}
      />
      <div className="flex flex-wrap gap-1.5">
        {items.map((it, i) => {
          const name = typeof it === 'string' ? it : it.name;
          return (
            <button key={i} onClick={() => onChange(items.filter((_, idx) => idx !== i))}>
              <Badge variant="accent">{name} ×</Badge>
            </button>
          );
        })}
      </div>
      <Button size="xs" variant="panel" loading={aiBusy} onClick={onAi}>
        <Sparkles size={11} /> {t('aiSkills')}
      </Button>
    </>
  );
}
