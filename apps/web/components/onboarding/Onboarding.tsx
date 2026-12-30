'use client';
import type { LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ArrowLeft,
  ArrowRight,
  X,
  Check,
  Zap,
  Bot,
  Trophy,
  Rocket,
  User as UserIcon,
  FileText,
  Users2,
  MessageSquare,
  Compass,
  Award
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore, ONBOARDING_TOTAL, type MissionState } from '@/stores/onboardingStore';
import { SCENES } from './StepScenes';
import { Particles } from '@/components/effects/Particles';
import { cn } from '@/lib/utils';

type StepId =
  'welcome' | 'identity' | 'jobs' | 'social' | 'communities' | 'ai' | 'messaging' | 'gamification' | 'mission';

const STEPS: StepId[] = [
  'welcome',
  'identity',
  'jobs',
  'social',
  'communities',
  'ai',
  'messaging',
  'gamification',
  'mission'
];

const accent = (chunks: React.ReactNode) => <span className="text-accent italic">{chunks}</span>;

interface MissionItem {
  key: keyof MissionState;
  labelKey: 'completeProfile' | 'buildCv' | 'joinCommunity' | 'postFeed' | 'generateRoadmap' | 'chatAi';
  xp: number;
  href: string;
  icon: LucideIcon;
}

const MISSIONS: MissionItem[] = [
  { key: 'profile', labelKey: 'completeProfile', xp: 50, href: '/profile', icon: UserIcon },
  { key: 'cv', labelKey: 'buildCv', xp: 50, href: '/cv-builder', icon: FileText },
  { key: 'community', labelKey: 'joinCommunity', xp: 25, href: '/communities', icon: Users2 },
  { key: 'firstPost', labelKey: 'postFeed', xp: 25, href: '/feed', icon: MessageSquare },
  { key: 'generateRoadmap', labelKey: 'generateRoadmap', xp: 40, href: '/roadmap', icon: Compass },
  { key: 'aiInteract', labelKey: 'chatAi', xp: 25, href: '/ai', icon: Bot }
];

export function Onboarding() {
  const t = useTranslations('onboarding');
  const tc = useTranslations('common');
  const { open, step, xp, missions, next, prev, setStep, skip, complete } = useOnboardingStore();

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') skip();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, next, prev, skip]);

  useEffect(() => {
    if (!open) return;
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = o;
    };
  }, [open]);

  const stepId = STEPS[step];
  const Scene = SCENES[step];
  const progress = ((step + 1) / ONBOARDING_TOTAL) * 100;
  const isFinal = step === ONBOARDING_TOTAL - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[200] grid place-items-center p-3 sm:p-6"
        >
          <div className="absolute inset-0 bg-black/80 backdrop-blur-2xl" />
          <Particles density={20} className="fixed inset-0 -z-10" />

          {/* Top progress */}
          <div className="absolute top-0 inset-x-0 h-1 bg-border/40 z-30">
            <motion.div
              animate={{ scaleX: progress / 100 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="h-full origin-left bg-accent"
            />
          </div>

          <button
            onClick={skip}
            className="absolute top-4 right-4 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill panel text-muted hover:text-fg transition text-xs"
            aria-label={t('skipAria')}
          >
            {t('skip')} <X size={12} />
          </button>

          <motion.div
            key={xp}
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className="absolute top-4 left-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 rounded-pill panel"
          >
            <Zap size={12} className="text-accent" />
            <span className="text-xs font-medium tabular-nums">{t('xp', { xp })}</span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(12px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 12, scale: 0.97, filter: 'blur(8px)' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-6xl rounded-3xl panel overflow-hidden shadow-xl border border-border/60 flex flex-col lg:flex-row"
          >
            {/* Scene */}
            <div className="relative w-full lg:w-7/12 aspect-[16/10] lg:aspect-auto lg:h-[620px] p-3 lg:p-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={stepId}
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(12px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.02, filter: 'blur(8px)' }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full"
                >
                  <Scene />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Copy + controls */}
            <div className="relative w-full lg:w-5/12 p-7 lg:p-10 flex flex-col">
              <AnimatePresence mode="wait">
                <motion.div
                  key={stepId + '-copy'}
                  initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  <p className="text-eyebrow mb-3">
                    {t('stepEyebrow', {
                      number: String(step + 1).padStart(2, '0'),
                      label: t(`steps.${stepId}.eyebrow`)
                    })}
                  </p>
                  <h2 className="font-display text-3xl lg:text-4xl tracking-tightest leading-[1.05]">
                    {t.rich(`steps.${stepId}.title`, { accent })}
                  </h2>
                  <p className="mt-4 text-muted leading-relaxed">{t(`steps.${stepId}.body`)}</p>

                  <div className="mt-5 flex items-start gap-3 p-3 rounded-2xl bg-surface-2/40 border border-border">
                    <div className="size-9 rounded-xl bg-accent grid place-items-center shrink-0">
                      <Bot size={14} className="text-accent-fg" />
                    </div>
                    <div>
                      <p className="text-2xs uppercase tracking-caps text-accent flex items-center gap-1.5">
                        <Sparkles size={10} /> WORK AI
                      </p>
                      <p className="text-sm mt-0.5">
                        {t.rich(`steps.${stepId}.guide`, {
                          xp,
                          strong: (chunks) => <span className="font-medium text-accent">{chunks}</span>,
                          num: (chunks) => <span className="tabular-nums">{chunks}</span>
                        })}
                      </p>
                    </div>
                  </div>

                  {isFinal && <MissionList missions={missions} />}
                </motion.div>
              </AnimatePresence>

              <div className="mt-7 flex items-center gap-1.5">
                {STEPS.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setStep(i)}
                    aria-label={t('goToStep', { number: i + 1 })}
                    className="group p-1"
                  >
                    <motion.span
                      animate={{
                        width: i === step ? 28 : 8,
                        backgroundColor:
                          i === step ? 'var(--accent)' : i < step ? 'var(--fg-soft)' : 'var(--border-strong)'
                      }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="block h-1.5 rounded-full"
                    />
                  </button>
                ))}
                <span className="ml-auto text-2xs text-muted font-mono">
                  {String(step + 1).padStart(2, '0')} / {String(ONBOARDING_TOTAL).padStart(2, '0')}
                </span>
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="panel" size="lg" onClick={prev} disabled={step === 0} aria-label={t('previous')}>
                  <ArrowLeft size={16} />
                </Button>
                {isFinal ? (
                  <Button variant="accent" size="lg" onClick={complete} className="flex-1">
                    <Rocket size={16} /> {t('launch')}
                  </Button>
                ) : (
                  <Button variant="accent" size="lg" onClick={next} className="flex-1">
                    {tc('continue')} <ArrowRight size={16} />
                  </Button>
                )}
              </div>

              <p className="mt-4 text-2xs text-muted hidden md:block">
                <kbd className="px-1 py-0.5 rounded border border-border bg-surface text-[10px]">←</kbd>
                <kbd className="ml-1 px-1 py-0.5 rounded border border-border bg-surface text-[10px]">→</kbd>{' '}
                {t('navigate')} ·
                <kbd className="ml-1 px-1 py-0.5 rounded border border-border bg-surface text-[10px]">esc</kbd>{' '}
                {t('skipHint')}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MissionList({ missions }: { missions: MissionState }) {
  const t = useTranslations('onboarding');
  const done = MISSIONS.filter((m) => missions[m.key]).length;
  const total = MISSIONS.length;
  const pct = (done / total) * 100;
  const maxXp = MISSIONS.reduce((s, m) => s + m.xp, 0);

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between mb-2">
        <p className="text-eyebrow flex items-center gap-1.5">
          <Trophy size={11} className="text-warning" /> {t('missions')}
        </p>
        <span className="text-2xs text-muted tabular-nums">
          {done} / {total}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden mb-3">
        <motion.div
          animate={{ scaleX: pct / 100 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="h-full origin-left bg-accent"
        />
      </div>
      <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {MISSIONS.map((m, i) => {
          const isDone = !!missions[m.key];
          return (
            <motion.li
              key={m.key}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Link
                href={m.href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2 transition',
                  isDone ? 'bg-success/10 text-success' : 'bg-surface hover:bg-surface-2'
                )}
              >
                <span
                  className={cn(
                    'size-7 rounded-lg grid place-items-center shrink-0',
                    isDone ? 'bg-success/20' : 'bg-bg-elev'
                  )}
                >
                  {isDone ? <Check size={13} /> : <m.icon size={13} />}
                </span>
                <p className={cn('flex-1 text-sm', isDone && 'line-through opacity-70')}>{t(m.labelKey)}</p>
                <span className="text-2xs font-medium tabular-nums">{t('xpGain', { xp: m.xp })}</span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
      <div className="mt-3 inline-flex items-center gap-1.5 text-2xs text-muted">
        <Award size={11} className="text-accent" />
        {t.rich('earnAll', {
          xp: maxXp,
          strong: (chunks) => <span className="font-medium text-fg">{chunks}</span>
        })}
      </div>
    </div>
  );
}
