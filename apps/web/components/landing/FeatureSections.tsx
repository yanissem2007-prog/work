import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, CalendarDays, Check, FolderOpen, Hash, Megaphone, Sparkles } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';
import { COMMUNITY_TOPICS } from './landing.data';
import { FLIP, SECTION } from './styles';

type Feature = 'network' | 'communities' | 'ai' | 'cv';

export function FeatureSections() {
  return (
    <>
      <FeatureBlock id="network" href="/feed" visual={<NetworkVisual />} />
      <Communities />
      <FeatureBlock id="ai" href="/ai" visual={<AiVisual />} dark />
      <FeatureBlock id="cv" href="/cv-builder" visual={<CvVisual />} flip />
    </>
  );
}

function FeatureText({ id, href, dark }: { id: Feature; href: string; dark?: boolean }) {
  const t = useTranslations(`landing.${id}`);
  return (
    <div>
      <h2 className="max-w-[18ch] text-3xl font-semibold leading-tight tracking-tighter">{t('title')}</h2>
      <p className={cn('mt-4 max-w-[48ch] leading-relaxed', dark ? 'text-[#b4bbd8]' : 'text-muted')}>{t('body')}</p>
      <ul className="mt-6 space-y-2.5">
        {(['a', 'b', 'c'] as const).map((k) => (
          <li key={k} className="flex gap-3">
            <Check size={18} className={cn('mt-0.5 shrink-0', dark ? 'text-[#9d8bff]' : 'text-accent')} />
            {t(`points.${k}`)}
          </li>
        ))}
      </ul>
      <Link
        href={href}
        className={cn(
          'mt-8 inline-flex items-center gap-2 font-medium hover:underline',
          dark ? 'text-[#b1a3ff]' : 'text-accent'
        )}
      >
        {t('cta')} <ArrowRight size={16} className={FLIP} />
      </Link>
    </div>
  );
}

function FeatureBlock(props: { id: Feature; href: string; visual: React.ReactNode; dark?: boolean; flip?: boolean }) {
  return (
    <section className={cn('border-b border-border', props.dark && 'midnight border-transparent')}>
      <div className={`${SECTION} grid gap-12 py-20 sm:py-24 lg:grid-cols-2 lg:items-center lg:gap-20`}>
        <div className={cn(props.flip && 'lg:order-2')}>
          <FeatureText id={props.id} href={props.href} dark={props.dark} />
        </div>
        <div className="min-w-0">{props.visual}</div>
      </div>
    </section>
  );
}

function ExampleNote({ className }: { className?: string }) {
  const t = useTranslations('landing');
  return <p className={cn('mt-3 text-sm text-muted', className)}>{t('example')}</p>;
}

/** A post with the reason it is shown, which the real feed displays too. */
function NetworkVisual() {
  const t = useTranslations('landing.network.visual');
  return (
    <div>
      <div className="flex gap-2 text-sm">
        {(['forYou', 'following', 'career'] as const).map((k, i) => (
          <span
            key={k}
            className={cn('rounded-pill px-3.5 py-1.5', i === 0 ? 'bg-fg font-medium text-bg' : 'text-muted')}
          >
            {t(k)}
          </span>
        ))}
      </div>
      <article className="mt-3 rounded-2xl border border-border bg-bg-elev p-6 shadow-md">
        <p className="text-sm text-accent">{t('reason')}</p>
        <div className="mt-4 flex items-center gap-3">
          <Avatar name="Sara Bouali" />
          <div>
            <p className="font-medium">Sara Bouali</p>
            <p className="text-sm text-muted">{t('role')}</p>
          </div>
        </div>
        <p className="mt-4 text-lg leading-relaxed">{t('post')}</p>
      </article>
      <div className="ms-10 rounded-b-2xl border border-t-0 border-border bg-surface p-5 sm:ms-16">
        <p className="text-sm font-medium">Yacine Brahimi</p>
        <p className="mt-1 text-sm">{t('reply')}</p>
      </div>
      <ExampleNote />
    </div>
  );
}

function Communities() {
  const t = useTranslations('landing.communities');
  const rooms = [
    { id: 'discussions', icon: Hash },
    { id: 'news', icon: Megaphone },
    { id: 'resources', icon: FolderOpen },
    { id: 'events', icon: CalendarDays }
  ] as const;
  return (
    <section className="border-b border-border bg-bg-elev">
      <div className={`${SECTION} py-20 sm:py-24`}>
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
          <FeatureText id="communities" href="/communities" />
          <dl className="self-center">
            {rooms.map(({ id, icon: Icon }) => (
              <div key={id} className="flex gap-4 border-b border-border py-4 first:border-t">
                <Icon size={20} className="mt-0.5 shrink-0 text-blue" />
                <div>
                  <dt className="font-medium">{t(`rooms.${id}.t`)}</dt>
                  <dd className="mt-0.5 text-sm text-muted">{t(`rooms.${id}.d`)}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
        <ul className="mt-14 flex flex-wrap gap-2.5" aria-label={t('topicsLabel')}>
          {COMMUNITY_TOPICS.map((id) => (
            <li key={id} className="rounded-pill border border-border-strong px-4 py-2 text-sm">
              {t(`topics.${id}`)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function AiVisual() {
  const t = useTranslations('landing.ai.visual');
  return (
    <div>
      <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.05] p-5 sm:p-7">
        <p className="ms-auto w-fit max-w-[85%] rounded-2xl bg-[#5b3df5] px-4 py-3 text-white">{t('question')}</p>
        <div className="flex gap-3">
          <Sparkles size={18} className="mt-1 shrink-0 text-[#9d8bff]" />
          <div className="leading-relaxed">
            <p>{t('answer')}</p>
            <ol className="mt-3 space-y-2">
              {(['a', 'b', 'c'] as const).map((k, i) => (
                <li key={k} className="flex gap-3">
                  <span className="tabular-nums text-[#9d8bff]">{i + 1}.</span> {t(`steps.${k}`)}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <ExampleNote className="text-[#99a2c4]" />
    </div>
  );
}

/** A CV before and after its line was rewritten. */
function CvVisual() {
  const t = useTranslations('landing.cv.visual');
  return (
    <div>
      <div className="relative rounded-2xl bg-surface p-6 sm:p-10">
        <div className="mx-auto max-w-[400px] rounded-sm bg-white p-7 text-[#0a1024] shadow-lg">
          <p className="text-xl font-semibold tracking-snug">Amine Kaci</p>
          <p className="text-sm text-[#5b3df5]">{t('role')}</p>
          <p className="mt-5 border-b border-[#dde0ec] pb-1 text-sm font-semibold">{t('experience')}</p>
          <p className="mt-2 text-sm font-medium">{t('job')}</p>
          <p className="mt-2 text-sm text-[#666e8c] line-through">{t('before')}</p>
          <p className="mt-1 rounded-sm bg-[#ece8ff] px-2 py-1 text-sm">{t('after')}</p>
          <p className="mt-5 border-b border-[#dde0ec] pb-1 text-sm font-semibold">{t('languages')}</p>
          <p className="mt-2 text-sm">{t('languageList')}</p>
        </div>
      </div>
      <ExampleNote />
    </div>
  );
}
