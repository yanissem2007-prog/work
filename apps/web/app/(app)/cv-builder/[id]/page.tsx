'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Reorder, AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Cloud, Plus, Printer, Share2, GripVertical, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Cv, CvSection, CvSectionType, CvTemplate } from '@work/types';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { SectionEditor } from '@/components/cv/SectionEditor';
import { CvDocument } from '@/components/cv/CvDocument';
import { VersionHistory } from '@/components/cv/VersionHistory';
import { Select } from '@/components/ui/Select';
import { LOCALES, LOCALE_META, type Locale } from '@/i18n/config';
import { retitle, sectionTitles } from '@/lib/cvLanguage';
import { cn } from '@/lib/utils';
import { CvThumbnail } from '@/components/cv/CvThumbnail';

const TEMPLATES: CvTemplate[] = ['minimal', 'editorial', 'brutalist', 'mono', 'ats'];

/** Fixed values: a printed CV must not change with the site's theme. */
const ACCENTS = ['#5b3df5', '#1f5eff', '#0f766e', '#b45309', '#be123c', '#111827'];

const ADDABLE: CvSectionType[] = ['certifications', 'languages', 'projects', 'links'];

export default function CvEditorPage() {
  const t = useTranslations('cv.editor');
  const ts = useTranslations('cv.sectionTypes');
  const tpub = useTranslations('cv.public');
  const { id } = useParams();
  const router = useRouter();
  const locale = useLocale();

  const { data: initial, isLoading } = useQuery<Cv>({
    queryKey: ['cv', id],
    queryFn: async () => (await api.get(`/cv/${id}`)).data.data
  });

  const [cv, setCv] = useState<Cv | null>(null);
  useEffect(() => {
    if (initial && !cv) setCv(initial);
  }, [initial, cv]);

  // Autosave (debounced)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const dirtyRef = useRef(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!cv || !dirtyRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setSaveState('saving');
    timerRef.current = setTimeout(async () => {
      try {
        await api.patch(`/cv/${cv._id}`, {
          title: cv.title,
          template: cv.template,
          accent: cv.accent,
          language: cv.language,
          sections: cv.sections
        });
        setSaveState('saved');
        setTimeout(() => setSaveState('idle'), 1200);
      } catch {
        toast.error(t('autosaveFailed'));
        setSaveState('idle');
      }
    }, 800);
  }, [cv, t]);

  function update<K extends keyof Cv>(key: K, value: Cv[K]) {
    if (!cv) return;
    dirtyRef.current = true;
    setCv({ ...cv, [key]: value });
  }

  async function changeLanguage(language: NonNullable<Cv['language']>) {
    const titles = await sectionTitles();
    dirtyRef.current = true;
    setCv((c) => c && { ...c, language, sections: retitle(c.sections, titles, language) });
  }

  function showRestored(restored: Cv) {
    if (timerRef.current) clearTimeout(timerRef.current);
    dirtyRef.current = false;
    setSaveState('idle');
    setCv(restored);
  }

  function patchSection(id: string, next: CvSection) {
    if (!cv) return;
    dirtyRef.current = true;
    setCv({ ...cv, sections: cv.sections.map((s) => (s.id === id ? next : s)) });
  }

  function removeSection(id: string) {
    if (!cv) return;
    dirtyRef.current = true;
    setCv({ ...cv, sections: cv.sections.filter((s) => s.id !== id) });
  }

  function addSection(type: CvSectionType) {
    if (!cv) return;
    dirtyRef.current = true;
    setCv({
      ...cv,
      sections: [
        ...cv.sections,
        {
          id: crypto.randomUUID(),
          type,
          title: ts(type),
          visible: true,
          items: [],
          content: ''
        }
      ]
    });
  }

  function reorder(newOrder: CvSection[]) {
    if (!cv) return;
    dirtyRef.current = true;
    setCv({ ...cv, sections: newOrder });
  }

  function exportPdf() {
    // Use browser print (CSS @page handles paper size)
    window.print();
  }

  async function stopSharing() {
    try {
      await api.delete(`/cv/${id}/publish`);
      setCv((c) => c && { ...c, publicSlug: undefined });
      toast.success(t('unshared'));
    } catch {
      toast.error(t('shareFailed'));
    }
  }

  async function share() {
    try {
      const r = await api.post(`/cv/${id}/publish`);
      const url = `${window.location.origin}/cv/${r.data.data.publicSlug}`;
      setCv((c) => c && { ...c, publicSlug: r.data.data.publicSlug });
      await navigator.clipboard.writeText(url);
      toast.success(t('linkCopied'));
    } catch {
      toast.error(t('shareFailed'));
    }
  }

  if (!initial && !isLoading) return <p className="py-20 text-center text-muted">{tpub('notFound')}</p>;
  if (!cv)
    return (
      <div className="grid place-items-center py-20">
        <Spinner />
      </div>
    );

  const language = cv.language ?? (locale as Locale);
  const addable = ADDABLE.filter((type) => !cv.sections.some((s) => s.type === type));

  return (
    <div className="app-canvas flex flex-col">
      {/* Toolbar */}
      <header className="no-print h-14 px-4 border-b border-border flex items-center gap-3 bg-bg-elev">
        <button
          onClick={() => router.push('/cv-builder')}
          className="p-1.5 rounded-lg hover:bg-surface text-muted"
          aria-label={t('back')}
        >
          <ArrowLeft size={16} />
        </button>
        <input
          value={cv.title}
          onChange={(e) => update('title', e.target.value)}
          aria-label={t('titleLabel')}
          className="bg-transparent text-sm font-medium outline-none min-w-0 flex-1"
        />
        <div className="hidden items-center gap-2 text-sm text-muted sm:flex">
          {saveState === 'saving' && (
            <>
              <Loader2 size={11} className="animate-spin" /> {t('saving')}
            </>
          )}
          {saveState === 'saved' && (
            <>
              <Check size={11} className="text-success" /> {t('saved')}
            </>
          )}
          {saveState === 'idle' && (
            <>
              <Cloud size={11} /> {t('allSaved')}
            </>
          )}
        </div>

        <VersionHistory cvId={cv._id} onRestored={showRestored} />
        {cv.publicSlug && (
          <Button size="sm" variant="ghost" onClick={stopSharing}>
            {t('stopSharing')}
          </Button>
        )}
        <Button size="sm" variant="panel" onClick={share}>
          <Share2 size={13} /> {t('share')}
        </Button>
        <Button size="sm" variant="accent" onClick={exportPdf}>
          <Printer size={13} /> {t('exportPdf')}
        </Button>
      </header>

      <div className="no-print grid grid-cols-2 border-b border-border lg:hidden">
        {(['edit', 'preview'] as const).map((p) => (
          <button
            key={p}
            aria-pressed={pane === p}
            onClick={() => setPane(p)}
            className={cn('py-2.5 text-sm', pane === p ? 'border-b-2 border-accent font-medium' : 'text-muted')}
          >
            {t(p)}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 grid lg:grid-cols-[420px_minmax(0,1fr)] overflow-hidden">
        {/* Left — editor */}
        <aside
          className={cn(
            'overflow-y-auto border-e border-border p-4 space-y-4 no-print lg:block',
            pane === 'preview' && 'hidden'
          )}
        >
          {/* Template / accent */}
          <section className="panel rounded-2xl p-4">
            <div className="mb-4">
              <Select
                label={t('language')}
                value={language}
                onChange={(e) => void changeLanguage(e.target.value as Locale)}
              >
                {LOCALES.map((l) => (
                  <option key={l} value={l}>
                    {LOCALE_META[l].label}
                  </option>
                ))}
              </Select>
            </div>
            <p className="text-eyebrow mb-3">{t('template')}</p>
            <div className="grid grid-cols-3 gap-3">
              {TEMPLATES.map((tpl) => {
                const active = cv.template === tpl;
                return (
                  <button
                    key={tpl}
                    onClick={() => update('template', tpl)}
                    aria-pressed={active}
                    className="text-center text-sm"
                  >
                    <span
                      className={cn(
                        'block overflow-hidden rounded-lg border-2',
                        active ? 'border-accent' : 'border-border hover:border-border-strong'
                      )}
                    >
                      <CvThumbnail cv={{ ...cv, template: tpl }} />
                    </span>
                    <span className="mt-1 block">{t(`templates.${tpl}`)}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-eyebrow mt-4 mb-2">{t('accent')}</p>
            <div className="flex gap-2">
              {ACCENTS.map((a) => (
                <button
                  key={a}
                  onClick={() => update('accent', a)}
                  className={cn(
                    'size-7 rounded-full border-2 transition',
                    cv.accent === a ? 'border-fg scale-110' : 'border-transparent'
                  )}
                  style={{ background: a }}
                  aria-label={a}
                />
              ))}
            </div>
          </section>

          {/* Sections — drag-reorder */}
          <Reorder.Group axis="y" values={cv.sections} onReorder={reorder} className="space-y-2.5">
            {cv.sections.map((s) => (
              <Reorder.Item
                key={s.id}
                value={s}
                className="cursor-default"
                whileDrag={{ scale: 1.02, boxShadow: '0 10px 40px -10px rgb(0 0 0 / 0.4)' }}
              >
                <SectionEditor
                  section={s}
                  language={language}
                  onChange={(next) => patchSection(s.id, next)}
                  onRemove={() => removeSection(s.id)}
                  dragHandle={
                    <span className="cursor-grab active:cursor-grabbing text-muted hover:text-fg p-1">
                      <GripVertical size={14} />
                    </span>
                  }
                />
              </Reorder.Item>
            ))}
          </Reorder.Group>

          {/* Add section */}
          {addable.length > 0 && (
            <section className="panel rounded-2xl p-4">
              <p className="text-eyebrow mb-3">{t('addSection')}</p>
              <div className="grid grid-cols-2 gap-2">
                {addable.map((type) => (
                  <Button key={type} size="xs" variant="panel" onClick={() => addSection(type)}>
                    <Plus size={11} /> {ts(type)}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </aside>

        {/* Right — live preview */}
        <div
          className={cn(
            'overflow-y-auto bg-surface-2 p-3 sm:p-6 lg:block print:block print:bg-white print:p-0',
            pane === 'edit' && 'hidden'
          )}
        >
          <motion.div
            layout
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="cv-page mx-auto bg-white text-black shadow-xl"
            style={{
              width: '210mm',
              minHeight: '297mm',
              maxWidth: '100%'
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={cv.template}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <CvDocument cv={cv} />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          .app-canvas,
          .app-canvas > div {
            display: block !important;
            height: auto !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          .no-print,
          .app-canvas > .no-print {
            display: none !important;
          }
          main {
            max-width: none !important;
            padding: 0 !important;
          }
          html,
          body {
            background: #fff !important;
          }
          .cv-page {
            box-shadow: none !important;
            width: 100% !important;
          }
        }
        @page {
          size: A4;
          margin: 0;
        }
      `}</style>
    </div>
  );
}
