'use client';
import { Fragment } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Cv, CvSection } from '@work/types';
import { cn } from '@/lib/utils';

type Personal = {
  name?: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  website?: string;
  photo?: string;
};
type ExpItem = {
  company?: string;
  role?: string;
  start?: string;
  end?: string;
  current?: boolean;
  location?: string;
  description?: string;
};
type EduItem = { school?: string; degree?: string; field?: string; start?: string; end?: string };
type ProjectItem = { title?: string; description?: string; url?: string };
type SkillItem = { name?: string } | string;
type LanguageItem = { name?: string; level?: string };
type CertificationItem = { name?: string; issuer?: string; year?: string };
type LinkItem = { label?: string; url?: string };

function personal(s?: CvSection): Personal {
  return (s?.items?.[0] as Personal) ?? {};
}

function fmtDate(d: string | undefined, locale: string) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString(locale, { month: 'short', year: 'numeric' });
}

function Photo({ src, className }: { src?: string; className?: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element -- printed as is, from the member's own storage
  return <img src={src} alt="" className={cn('size-24 shrink-0 rounded-full object-cover', className)} />;
}

/** Each detail keeps its own direction: a phone number stays readable in an Arabic CV. */
function Contact({ items, separator = ' · ' }: { items: (string | undefined)[]; separator?: string }) {
  return items.filter(Boolean).map((item, i) => (
    <Fragment key={i}>
      {i > 0 && separator}
      <bdi>{item}</bdi>
    </Fragment>
  ));
}

/** What gets printed: sections switched on that hold something. */
function visibleSections(cv: Cv): CvSection[] {
  const hasText = (item: unknown) =>
    typeof item === 'string' ? !!item : Object.values(item ?? {}).some((v) => typeof v === 'string' && v.trim());
  return cv.sections.filter((s) => s.visible && (s.content?.trim() || s.items?.some(hasText)));
}

interface PreviewProps {
  cv: Cv;
}

/** Heading for a section: the user's own title, else the localised section type. */
function useSectionHeading() {
  const t = useTranslations('cv.sectionTypes');
  return (s: CvSection) => s.title || t(s.type);
}

/* ─── MINIMAL ─── */
export function MinimalTemplate({ cv }: PreviewProps) {
  const visible = visibleSections(cv);
  const p = personal(visible.find((s) => s.type === 'personal'));
  const t = useTranslations('ui.cvTemplate');
  const heading = useSectionHeading();
  return (
    <article className="p-12 text-black font-sans leading-relaxed" style={{ fontSize: 11 }}>
      <header className="mb-6 flex items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl tracking-tight font-semibold">{p.name || t('yourName')}</h1>
          <p className="text-base text-neutral-600 mt-1">{p.headline}</p>
          <p className="text-xs text-neutral-500 mt-2">
            <Contact items={[p.email, p.phone, p.location, p.website]} />
          </p>
        </div>
        <Photo src={p.photo} />
      </header>

      {visible.map((s) => {
        if (s.type === 'personal') return null;
        return (
          <section key={s.id} className="mb-5">
            <h2
              className="text-[10px] uppercase tracking-[0.18em] text-neutral-500 font-medium mb-2"
              style={{ borderBottom: `2px solid ${cv.accent}`, paddingBottom: 4 }}
            >
              {heading(s)}
            </h2>
            <SectionBody section={s} />
          </section>
        );
      })}
    </article>
  );
}

/* ─── EDITORIAL — two columns ─── */
export function EditorialTemplate({ cv }: PreviewProps) {
  const visible = visibleSections(cv);
  const p = personal(visible.find((s) => s.type === 'personal'));
  const t = useTranslations('ui.cvTemplate');
  const heading = useSectionHeading();
  const main = visible.filter((s) => ['summary', 'experience', 'projects'].includes(s.type));
  const side = visible.filter((s) => ['skills', 'education', 'languages', 'certifications', 'links'].includes(s.type));

  return (
    <article className="text-black font-serif leading-relaxed" style={{ fontSize: 11 }}>
      <div className="flex items-center justify-between gap-6 p-10 text-white" style={{ background: cv.accent }}>
        <div>
          <h1 className="text-4xl tracking-tighter font-bold">{p.name || t('yourName')}</h1>
          <p className="text-lg mt-1 opacity-90">{p.headline}</p>
        </div>
        <Photo src={p.photo} />
      </div>
      <div className="grid grid-cols-[1fr_180px] gap-8 p-10">
        <div>
          <p className="text-xs text-neutral-500 mb-6">
            <Contact items={[p.email, p.phone, p.location, p.website]} />
          </p>
          {main.map((s) => (
            <section key={s.id} className="mb-6">
              <h2 className="font-bold text-base mb-2 italic" style={{ color: cv.accent }}>
                {heading(s)}
              </h2>
              <SectionBody section={s} />
            </section>
          ))}
        </div>
        <aside className="space-y-6">
          {side.map((s) => (
            <section key={s.id}>
              <h3 className="text-[10px] uppercase tracking-caps text-neutral-500 font-bold mb-2">{heading(s)}</h3>
              <SectionBody section={s} dense />
            </section>
          ))}
        </aside>
      </div>
    </article>
  );
}

/* ─── BRUTALIST ─── */
export function BrutalistTemplate({ cv }: PreviewProps) {
  const visible = visibleSections(cv);
  const p = personal(visible.find((s) => s.type === 'personal'));
  const t = useTranslations('ui.cvTemplate');
  const heading = useSectionHeading();
  return (
    <article className="p-10 text-black bg-white font-mono leading-snug" style={{ fontSize: 10.5 }}>
      <header className="border-4 border-black p-4 mb-6">
        <h1 className="text-3xl font-black uppercase tracking-tighter">{p.name || t('yourName')}</h1>
        <p className="text-sm uppercase mt-1">{p.headline}</p>
        <p className="text-[10px] mt-2">
          <Contact items={[p.email, p.phone, p.location]} separator=" / " />
        </p>
      </header>
      {visible.map((s) => {
        if (s.type === 'personal') return null;
        return (
          <section key={s.id} className="mb-5 border-s-4 ps-3" style={{ borderColor: cv.accent }}>
            <h2 className="text-xs font-black uppercase tracking-tight mb-1">— {heading(s)}</h2>
            <SectionBody section={s} mono />
          </section>
        );
      })}
    </article>
  );
}

/* ─── MONO — premium dark/light typographic ─── */
export function MonoTemplate({ cv }: PreviewProps) {
  const visible = visibleSections(cv);
  const p = personal(visible.find((s) => s.type === 'personal'));
  const heading = useSectionHeading();
  return (
    <article className="p-12 text-neutral-900 bg-[#fafaf7] leading-relaxed" style={{ fontSize: 11 }}>
      <header className="flex items-end justify-between mb-8 pb-4 border-b border-neutral-200">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">{p.name}</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{p.headline}</p>
        </div>
        <div className="text-end text-xs text-neutral-500 leading-tight">
          {p.email && (
            <p>
              <bdi>{p.email}</bdi>
            </p>
          )}
          {p.phone && (
            <p>
              <bdi>{p.phone}</bdi>
            </p>
          )}
          {p.location && (
            <p>
              <bdi>{p.location}</bdi>
            </p>
          )}
          {p.website && (
            <p>
              <bdi>{p.website}</bdi>
            </p>
          )}
        </div>
      </header>
      {visible.map((s) => {
        if (s.type === 'personal') return null;
        return (
          <section key={s.id} className="mb-6 grid grid-cols-[110px_1fr] gap-4">
            <h2 className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 pt-1">{heading(s)}</h2>
            <div>
              <SectionBody section={s} />
            </div>
          </section>
        );
      })}
    </article>
  );
}

/* ─── ATS: one column, plain text, no photo, so parsing software reads it in order ─── */
export function AtsTemplate({ cv }: PreviewProps) {
  const visible = visibleSections(cv);
  const p = personal(visible.find((s) => s.type === 'personal'));
  const t = useTranslations('ui.cvTemplate');
  const heading = useSectionHeading();
  return (
    <article
      className="p-12 leading-relaxed text-black"
      style={{ fontSize: 11, fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <h1 className="text-xl font-bold">{p.name || t('yourName')}</h1>
      <p>{p.headline}</p>
      <p className="mb-5">
        <Contact items={[p.email, p.phone, p.location, p.website]} separator=" | " />
      </p>
      {visible
        .filter((s) => s.type !== 'personal')
        .map((s) => (
          <section key={s.id} className="mb-4">
            <h2 className="mb-1.5 border-b border-black text-sm font-bold">{heading(s)}</h2>
            {s.type === 'skills' ? (
              <p>{(s.items as SkillItem[]).map(skillName).join(', ')}</p>
            ) : (
              <SectionBody section={s} />
            )}
          </section>
        ))}
    </article>
  );
}

const skillName = (it: SkillItem) => (typeof it === 'string' ? it : (it.name ?? ''));

/* ─── Body renderer ─── */
function SectionBody({ section: s, dense, mono }: { section: CvSection; dense?: boolean; mono?: boolean }) {
  const tProfile = useTranslations('profile');
  const locale = useLocale();
  switch (s.type) {
    case 'summary':
      return <p className="text-sm">{s.content || '—'}</p>;

    case 'experience':
      return (
        <div className="space-y-3">
          {(s.items as ExpItem[]).map((it, i) => (
            <div key={i}>
              <div className="flex items-baseline justify-between gap-4">
                <p className={mono ? 'font-bold uppercase' : 'font-medium'}>
                  {it.role || '—'} <span className="text-neutral-500">· {it.company}</span>
                </p>
                <p className="text-[10px] text-neutral-500 shrink-0">
                  {fmtDate(it.start, locale)} – {it.current ? tProfile('present') : fmtDate(it.end, locale)}
                </p>
              </div>
              {it.location && <p className="text-[10px] text-neutral-500">{it.location}</p>}
              {it.description && (
                <p className="mt-1 text-[11px] whitespace-pre-line text-neutral-700">{it.description}</p>
              )}
            </div>
          ))}
        </div>
      );

    case 'education':
      return (
        <div className="space-y-2">
          {(s.items as EduItem[]).map((it, i) => (
            <div key={i}>
              <div className="flex items-baseline justify-between gap-4">
                <p className={mono ? 'font-bold uppercase' : 'font-medium'}>{it.school}</p>
                <p className="text-[10px] text-neutral-500">
                  {fmtDate(it.start, locale)} – {fmtDate(it.end, locale)}
                </p>
              </div>
              <p className="text-[10px] text-neutral-600">{[it.degree, it.field].filter(Boolean).join(' · ')}</p>
            </div>
          ))}
        </div>
      );

    case 'skills':
      return (
        <div className={dense ? 'flex flex-col gap-0.5' : 'flex flex-wrap gap-1.5'}>
          {(s.items as SkillItem[]).map((it, i) => {
            const label = skillName(it);
            return dense ? (
              <span key={i} className="text-[11px]">
                {label}
              </span>
            ) : (
              <span key={i} className="text-[10px] px-1.5 py-0.5 border border-neutral-300 rounded">
                {label}
              </span>
            );
          })}
        </div>
      );

    case 'projects':
      return (
        <div className="space-y-2">
          {(s.items as ProjectItem[]).map((p, i) => (
            <div key={i}>
              <p className="font-medium">
                {p.title}
                {p.url && <span className="text-neutral-500 text-[10px]"> · {p.url}</span>}
              </p>
              {p.description && <p className="text-[11px] text-neutral-600">{p.description}</p>}
            </div>
          ))}
        </div>
      );

    case 'languages':
      return (
        <ul className="space-y-0.5 text-[11px]">
          {(s.items as LanguageItem[]).map((l, i) => (
            <li key={i}>
              {l.name}
              {l.level && <span className="text-neutral-500"> {tProfile(`levels.${l.level}`)}</span>}
            </li>
          ))}
        </ul>
      );

    case 'certifications':
      return (
        <ul className="space-y-0.5 text-[11px]">
          {(s.items as CertificationItem[]).map((c, i) => (
            <li key={i}>
              {c.name} <span className="text-neutral-500">{[c.issuer, c.year].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      );

    case 'links':
      return (
        <ul className="space-y-0.5">
          {(s.items as LinkItem[]).map((l, i) => (
            <li key={i} className="text-[11px]">
              <span className="text-neutral-500">{l.label}: </span>
              {l.url}
            </li>
          ))}
        </ul>
      );

    default:
      return <p className="text-xs text-neutral-500">{s.content}</p>;
  }
}

export const TEMPLATES_MAP = {
  minimal: MinimalTemplate,
  editorial: EditorialTemplate,
  brutalist: BrutalistTemplate,
  mono: MonoTemplate,
  ats: AtsTemplate
};
