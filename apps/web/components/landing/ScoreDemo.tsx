'use client';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { Plate } from '@/components/brand/Plate';
import { cn } from '@/lib/utils';
import { SCORE_STEPS, scoreFor, type ScoreStepId } from './landing.data';

/** Lets visitors try the readiness score before signing up. */
export function ScoreDemo() {
  const t = useTranslations('landing.score');
  const format = useFormatter();
  const [done, setDone] = useState<ReadonlySet<ScoreStepId>>(new Set(['profile']));

  const toggle = (id: ScoreStepId) =>
    setDone((prev) => new Set(prev.has(id) ? [...prev].filter((x) => x !== id) : [...prev, id]));

  return (
    <section id="score">
      <div className="mx-auto grid max-w-[1720px] gap-12 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
        <div>
          <h2 className="max-w-[10ch] font-display text-[length:clamp(3rem,7.5vw,8.5rem)] leading-[0.88] rtl:leading-[1.12]">
            {t('title')}
          </h2>
          <p className="mt-6 max-w-[46ch] text-xl text-fg-soft">{t('body')}</p>
          <div className="mt-8 flex items-center gap-4" aria-live="polite">
            <Plate size="xl" className="h-40 min-w-64 border-[6px] text-[8.5rem] sm:h-52 sm:min-w-80 sm:text-[11.5rem]">
              {scoreFor(done)}
            </Plate>
            <span className="text-3xl text-muted">/ 100</span>
          </div>
        </div>

        <fieldset className="self-center">
          <legend className="mb-3 text-lg font-semibold">{t('legend')}</legend>
          <div className="border-t border-border-strong">
            {SCORE_STEPS.map((s) => {
              const on = done.has(s.id);
              return (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-4 border-b border-border py-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2"
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(s.id)} className="sr-only" />
                  <span
                    aria-hidden
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-md border-2 border-fg',
                      on && 'border-plate-ink bg-plate text-plate-ink'
                    )}
                  >
                    {on && <Check size={18} strokeWidth={3} />}
                  </span>
                  <span className="text-xl">{t(`steps.${s.id}`)}</span>
                  <span className="ms-auto text-muted tabular-nums">+{format.number(s.points)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
