'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Download, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { BigPlate, currentSeries } from '@/components/plate/BigPlate';
import { downloadPlate } from '@/components/plate/downloadPlate';
import { WilayaMap } from '@/components/map/WilayaMap';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/hooks/useAuth';
import type { User } from '@work/types';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { formatPlate, isWilayaCode, wilayaFromLocation, wilayaName, type MemberPlate } from '@/lib/wilayas';

export default function PlatePage() {
  const { user } = useAuth({ required: true });
  if (!user) {
    return (
      <div className="grid place-items-center py-24">
        <Spinner />
      </div>
    );
  }
  return user.plate ? <Issued plate={user.plate} /> : <Claim location={user.location} />;
}

function Issued({ plate }: { plate: MemberPlate }) {
  const t = useTranslations('plate');
  const locale = useLocale();
  const path = `/plates/${formatPlate(plate).replace(/ /g, '-')}`;

  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  }

  return (
    <div className="space-y-8 py-4">
      <h1 className="font-display text-[length:clamp(3rem,7vw,6rem)] leading-[0.9]">{t('mine')}</h1>
      <BigPlate plate={plate} />
      <div className="flex flex-wrap gap-3">
        <Button
          size="lg"
          variant="accent"
          onClick={() => downloadPlate(plate).catch(() => toast.error(t('drawFailed')))}
        >
          <Download size={18} /> {t('download')}
        </Button>
        <Button size="lg" variant="panel" onClick={share}>
          <Link2 size={18} /> {t('share')}
        </Button>
      </div>
      <dl className="grid gap-6 border-t-2 border-fg pt-6 sm:grid-cols-3">
        {(
          [
            ['serial', String(plate.serial).padStart(5, '0'), { wilaya: wilayaName(plate.wilaya, locale) }],
            ['series', plate.series, { year: `20${plate.series.slice(1)}` }],
            ['wilaya', plate.wilaya, { wilaya: wilayaName(plate.wilaya, locale) }]
          ] as const
        ).map(([key, value, params]) => (
          <div key={key}>
            <dt className="font-sign text-5xl font-bold tabular-nums">{value}</dt>
            <dd className="mt-1 text-muted">{t(`legend.${key}`, params)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Claim({ location }: { location?: string }) {
  const t = useTranslations('plate');
  const locale = useLocale();
  const qc = useQueryClient();
  const [wilaya, setWilaya] = useState(wilayaFromLocation(location) ?? '16');

  // Coming from the public page, the wilaya picked there is already chosen.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('wilaya');
    if (asked && isWilayaCode(asked)) setWilaya(asked);
  }, []);

  const claim = useMutation({
    mutationFn: async () => (await api.post('/plates', { wilaya })).data.data as MemberPlate,
    // useAuth reads this cache first and copies it to the store.
    onSuccess: (plate) => qc.setQueryData<User>(['auth', 'me'], (me) => me && { ...me, plate }),
    onError: (e) => toast.error(apiErrorMessage(e, t('failed')))
  });

  return (
    <div className="space-y-8 py-4">
      <div>
        <h1 className="font-display text-[length:clamp(3rem,7vw,6rem)] leading-[0.9]">{t('claimTitle')}</h1>
        <p className="mt-4 max-w-[60ch] text-lg text-fg-soft">{t('claimBody')}</p>
      </div>
      <BigPlate plate={{ series: currentSeries(), wilaya }} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button size="xl" variant="accent" loading={claim.isPending} onClick={() => claim.mutate()}>
          {t('claim', { wilaya: `${wilaya} ${wilayaName(wilaya, locale)}` })}
        </Button>
        <p className="text-muted">{t('permanent')}</p>
      </div>
      <WilayaMap ground="paper" label={t('choose')} selected={wilaya} onSelect={setWilaya} className="max-w-3xl" />
    </div>
  );
}
