'use client';
import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { restoreSession } from '@/lib/api';

/** Shown while a lost session is recovered, instead of an app whose every request is refused. */
export function RestoreSession() {
  const t = useTranslations('errors');
  const [unreachable, setUnreachable] = useState(false);

  const restore = useCallback(async () => {
    setUnreachable(false);
    const outcome = await restoreSession();
    // The server then decides again: sign-in for private pages, public view for the others.
    if (outcome === 'ended') window.location.reload();
    if (outcome === 'unreachable') setUnreachable(true);
  }, []);

  useEffect(() => void restore(), [restore]);

  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      {unreachable ? (
        <div className="space-y-4">
          <p>{t('network')}</p>
          <Button variant="accent" onClick={restore}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <Spinner />
      )}
    </main>
  );
}
