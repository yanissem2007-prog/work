'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, Plus, X, Sparkles, Calendar, Building2, GraduationCap, User } from 'lucide-react';
import { api } from '@/lib/api';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';
import { EVENT_TYPES, type EventType } from '@/lib/eventTypes';
import { useAuthStore } from '@/stores/authStore';

type HostType = 'community' | 'user' | 'university';

interface MyCommunity {
  _id: string;
  slug: string;
  name: string;
  accent?: string;
}

export interface EditableEvent {
  _id: string;
  slug: string;
  title: string;
  type: string;
  description?: string;
  banner?: string;
  online: boolean;
  location?: string;
  meetingUrl?: string;
  startsAt: string;
  endsAt: string;
  capacity?: number;
  tags?: string[];
  prizes?: { title: string; value?: string }[];
}

/** ISO date to what a datetime-local input shows, in the reader's own time zone. */
function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Creates an event, or edits the one given. The host cannot change afterwards. */
export function EventForm({ event }: { event?: EditableEvent }) {
  const router = useRouter();
  const qc = useQueryClient();
  const t = useTranslations('events');
  const te = useTranslations('errors');
  const institution = useAuthStore((s) => (s.user?.role === 'university' ? s.user.universityName : undefined));
  // The account is read after the first render: nothing is preselected from it in the state.
  const [pickedHost, setHostType] = useState<HostType>();
  const hostType = pickedHost ?? (institution ? 'university' : 'community');
  const [hostSlug, setHostSlug] = useState('');
  const [title, setTitle] = useState(event?.title ?? '');
  const [pickedType, setType] = useState(event?.type as EventType | undefined);
  const type = pickedType ?? (institution ? 'career-fair' : 'workshop');
  const [description, setDescription] = useState(event?.description ?? '');
  const [banner, setBanner] = useState(event?.banner ?? '');
  const [online, setOnline] = useState(event?.online ?? true);
  const [location, setLocation] = useState(event?.location ?? '');
  const [meetingUrl, setMeetingUrl] = useState(event?.meetingUrl ?? '');
  const [startsAt, setStartsAt] = useState(toLocalInput(event?.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(event?.endsAt));
  const [capacity, setCapacity] = useState(event?.capacity ?? 0);
  const [prizes, setPrizes] = useState<{ title: string; value: string }[]>(
    (event?.prizes ?? []).map((p) => ({ title: p.title, value: p.value ?? '' }))
  );
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(event?.tags ?? []);
  const [busy, setBusy] = useState(false);

  const myCommunities = useQuery<MyCommunity[]>({
    enabled: !event && hostType === 'community',
    queryKey: ['communities', 'mine'],
    queryFn: async () => (await api.get('/communities/mine')).data.data
  });

  function addTag(v: string) {
    const tag = v.trim();
    if (!tag || tags.includes(tag)) {
      setTagInput('');
      return;
    }
    setTags([...tags, tag]);
    setTagInput('');
  }

  async function submit() {
    if (!title.trim() || !startsAt || !endsAt) {
      toast.error(t('create.requiredFields'));
      return;
    }
    if (new Date(endsAt) <= new Date(startsAt)) {
      toast.error(t('create.badDates'));
      return;
    }
    if (!event && hostType === 'community' && !hostSlug) {
      toast.error(t('create.pickCommunity'));
      return;
    }
    setBusy(true);
    try {
      const body = {
        title,
        type,
        description,
        banner: banner || undefined,
        online,
        location: location || undefined,
        meetingUrl: meetingUrl || undefined,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        capacity,
        tags,
        prizes: prizes.filter((p) => p.title.trim())
      };
      const host = { hostType, hostSlug: hostType === 'community' ? hostSlug : undefined };
      const r = event ? await api.patch(`/events/${event._id}`, body) : await api.post('/events', { ...body, ...host });
      if (event) void qc.invalidateQueries({ queryKey: ['event'] });
      router.push(`/events/${r.data.data.slug}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, te('generic')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <Calendar size={11} /> {t('hostCta')}
        </div>
        <h1 className="mt-3 font-display text-4xl tracking-tightest">
          {t(event ? 'detail.editEvent' : 'create.title')}
        </h1>
        <p className="mt-2 text-sm text-muted">{t('create.subtitle')}</p>
      </header>

      {!event && (
        <Card variant="panel" className="space-y-4">
          <div>
            <p className="text-eyebrow mb-2">{t('hostedBy')}</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'community' as const, label: t('create.hostCommunity'), icon: Building2 },
                institution
                  ? { id: 'university' as const, label: institution, icon: GraduationCap }
                  : { id: 'user' as const, label: t('create.hostYou'), icon: User }
              ].map((h) => (
                <button
                  key={h.id}
                  onClick={() => setHostType(h.id)}
                  className={cn(
                    'rounded-xl border p-4 text-start flex items-center gap-3 transition',
                    hostType === h.id
                      ? 'border-accent bg-surface-2'
                      : 'border-border bg-surface hover:border-border-strong'
                  )}
                >
                  <h.icon size={14} />
                  <span className="text-sm">{h.label}</span>
                </button>
              ))}
            </div>
          </div>

          {hostType === 'community' && (
            <div>
              <p className="text-eyebrow mb-2">{t('create.community')}</p>
              <div className="flex flex-wrap gap-1.5">
                {myCommunities.data?.length === 0 && (
                  <p className="text-sm text-muted">{t('create.noAdminCommunities')}</p>
                )}
                {myCommunities.data?.map((c) => (
                  <button
                    key={c._id}
                    onClick={() => setHostSlug(c.slug)}
                    className={cn(
                      'flex items-center gap-2 px-3 py-1.5 rounded-pill border text-xs transition',
                      hostSlug === c.slug
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-border bg-surface hover:border-border-strong'
                    )}
                  >
                    <span
                      className="size-4 rounded grid place-items-center text-[10px] font-medium text-white"
                      style={{ background: c.accent ?? 'var(--accent)' }}
                    >
                      {c.name.slice(0, 1)}
                    </span>
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <Card variant="panel" className="space-y-4">
        <Input
          label={t('create.titleLabel')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('create.titlePlaceholder')}
        />

        <div>
          <p className="text-eyebrow mb-2">{t('create.typeLabel')}</p>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_TYPES.map((option) => (
              <button
                key={option}
                onClick={() => setType(option)}
                className={cn(
                  'rounded-pill px-3 py-1 text-xs border transition',
                  type === option
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border bg-surface hover:border-border-strong'
                )}
              >
                {t(`type.${option}`)}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label={t('create.descriptionLabel')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('create.descriptionPlaceholder')}
          className="min-h-40"
        />

        <Input
          label={t('create.bannerLabel')}
          value={banner}
          onChange={(e) => setBanner(e.target.value)}
          placeholder="https://..."
        />
      </Card>

      <Card variant="panel" className="space-y-4">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-sm font-medium">{t('create.onlineEvent')}</span>
          <input
            type="checkbox"
            checked={online}
            onChange={(e) => setOnline(e.target.checked)}
            className="accent-[var(--accent)]"
          />
        </label>
        {online ? (
          <Input
            label={t('create.meetingUrl')}
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder="https://meet…"
          />
        ) : (
          <Input
            label={t('create.location')}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('create.locationPlaceholder')}
          />
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <Input
            label={t('create.startsAt')}
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
          <Input
            label={t('create.endsAt')}
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </div>

        <Input
          label={t('create.capacity')}
          type="number"
          value={capacity || ''}
          onChange={(e) => setCapacity(Number(e.target.value) || 0)}
        />
      </Card>

      {/* Prizes (hackathons mostly) */}
      {(type === 'hackathon' || type === 'conference') && (
        <Card variant="panel">
          <p className="text-eyebrow mb-3">{t('create.prizesOptional')}</p>
          {prizes.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_120px_auto] gap-2 mb-2">
              <Input
                variant="panel"
                size="sm"
                placeholder={t('create.prizeTitle')}
                value={p.title}
                onChange={(e) => setPrizes(prizes.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              />
              <Input
                variant="panel"
                size="sm"
                placeholder={t('create.prizeValue')}
                value={p.value}
                onChange={(e) => setPrizes(prizes.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
              />
              <button
                onClick={() => setPrizes(prizes.filter((_, j) => j !== i))}
                className="text-muted hover:text-danger"
                aria-label={t('create.removePrize')}
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <button
            onClick={() => setPrizes([...prizes, { title: '', value: '' }])}
            className="text-xs text-accent hover:underline inline-flex items-center gap-1"
          >
            <Plus size={11} /> {t('create.addPrize')}
          </button>
        </Card>
      )}

      <Card variant="panel">
        <p className="text-eyebrow mb-3">{t('create.tags')}</p>
        <Input
          variant="panel"
          size="sm"
          placeholder={t('create.tagPlaceholder')}
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag(tagInput);
            }
          }}
        />
        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={() => setTags(tags.filter((x) => x !== tag))}
                className="text-2xs px-2 py-0.5 rounded-pill bg-accent/10 text-accent border border-accent"
              >
                {tag} ×
              </button>
            ))}
          </div>
        )}
      </Card>

      <Button variant="accent" size="xl" className="w-full" loading={busy} onClick={submit}>
        <Sparkles size={16} /> {t(event ? 'create.save' : 'create.publish')} <ArrowRight size={16} />
      </Button>
    </div>
  );
}
