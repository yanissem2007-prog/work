import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Check, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { EXAMPLE_JOB, MILESTONES } from './landing.data';
import { FLIP, SECTION } from './styles';

const LINE = `M${MILESTONES.map((m) => `${m.x} ${m.y}`).join(' L')}`;

export function Hero() {
  const t = useTranslations('landing.hero');
  return (
    <section className="midnight relative overflow-hidden">
      <div className={`${SECTION} grid gap-14 pb-16 pt-16 sm:pt-20 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pb-24`}>
        <div className="animate-rise">
          <h1
            className="max-w-[12ch] font-semibold leading-[1.02] tracking-tightest"
            style={{ fontSize: 'clamp(2.75rem, 1.6rem + 4.2vw, 5rem)' }}
          >
            {t('title')}
          </h1>
          <p className="mt-6 max-w-[50ch] text-lg leading-relaxed text-[#b4bbd8]">{t('subtitle')}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex h-13 items-center justify-center gap-2 rounded-xl bg-[#6a4dff] px-7 py-3.5 font-medium text-white transition-colors hover:bg-[#7a60ff]"
            >
              {t('ctaPrimary')} <ArrowRight size={18} className={FLIP} />
            </Link>
            <Link
              href="/jobs"
              className="inline-flex items-center justify-center rounded-xl border border-white/25 px-7 py-3.5 font-medium transition-colors hover:bg-white/10"
            >
              {t('ctaSecondary')}
            </Link>
          </div>
        </div>
        <CareerLine />
      </div>
    </section>
  );
}

/**
 * The logo's line, stretched into a career: each turn is a moment, and next to
 * it what WORK does at that moment.
 */
function CareerLine() {
  const t = useTranslations('landing.hero');
  return (
    <div className="animate-rise [animation-delay:120ms]">
      <div className="relative" dir="ltr">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full animate-draw overflow-visible"
          aria-hidden
        >
          <path
            d={LINE}
            fill="none"
            stroke="#6a4dff"
            strokeWidth={5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol className="relative h-[230px] sm:h-[270px]">
          {MILESTONES.map((m, i) => (
            <li
              key={m.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 animate-rise"
              style={{ left: `${m.x}%`, top: `${m.y}%`, animationDelay: `${300 + i * 350}ms` }}
            >
              <span className="block size-4 rounded-full border-4 border-midnight bg-white" />
              <span
                dir="auto"
                className={`absolute top-6 whitespace-nowrap text-sm font-medium ${
                  i === 0 ? 'left-0' : i === MILESTONES.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                }`}
              >
                {t(`milestones.${m.id}`)}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <Preview />
    </div>
  );
}

function Preview() {
  const t = useTranslations('landing.hero.preview');
  const locale = useLocale();
  const amount = (n: number) => n.toLocaleString(locale);
  return (
    <figure className="mt-10 overflow-hidden rounded-2xl bg-bg-elev text-fg shadow-xl">
      <div className="grid sm:grid-cols-[1.15fr_1fr]">
        <div className="border-b border-border p-5 sm:border-b-0 sm:border-e">
          <p className="text-sm text-muted">{t('jobLabel')}</p>
          <p className="mt-2 text-lg font-semibold leading-snug">{t('jobTitle')}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <MapPin size={14} /> {EXAMPLE_JOB.company}, {t('city')}
          </p>
          <p className="mt-3 text-sm font-medium tabular-nums">
            {t('salary', { min: amount(EXAMPLE_JOB.salaryMin), max: amount(EXAMPLE_JOB.salaryMax) })}
          </p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {(['skills', 'city', 'level'] as const).map((why) => (
              <li key={why} className="flex items-center gap-2">
                <Check size={15} className="shrink-0 text-success" /> {t(`why.${why}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col divide-y divide-border">
          <div className="p-5">
            <p className="flex items-center gap-1.5 text-sm font-medium text-accent">
              <Sparkles size={15} /> {t('aiLabel')}
            </p>
            <p className="mt-2 text-sm leading-relaxed">{t('aiText')}</p>
          </div>
          <div className="flex gap-3 p-5">
            <Avatar name="Lina H" size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-medium">{t('communityName')}</p>
              <p className="mt-1 text-sm text-muted">{t('communityText')}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                <MessageCircle size={14} /> {t('replies', { n: 4 })}
              </p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="border-t border-border bg-surface px-5 py-2.5 text-sm text-muted">{t('note')}</figcaption>
    </figure>
  );
}
