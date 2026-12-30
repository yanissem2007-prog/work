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
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="max-w-[14ch] font-display text-[length:clamp(2.4rem,1.6rem+3vw,4.25rem)] leading-[0.95]">
            {t('title')}
          </h2>
          <p className="mt-5 max-w-[46ch] text-lg text-fg-soft">{t('body')}</p>
          <div className="mt-8 flex items-center gap-4" aria-live="polite">
            <Plate size="xl" className="min-w-44">
              {scoreFor(done)}
            </Plate>
            <span className="text-xl text-muted">/ 100</span>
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
                  className="flex cursor-pointer items-center gap-4 border-b border-border py-3.5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2"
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
                  <span className="text-lg">{t(`steps.${s.id}`)}</span>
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
