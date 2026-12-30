'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

/** Bookmark state for a job. Visitors are sent to sign in, then back here. */
export function useSaveJob(jobId: string, initial = false) {
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(initial), [initial]);

  async function toggle() {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(pathname)}`);
    if (busy) return;
    setBusy(true);
    setSaved(!saved);
    try {
      const { data } = await api.post(`/jobs/${jobId}/save`);
      setSaved(data.data.saved);
      void qc.invalidateQueries({ queryKey: ['saved-jobs'] });
    } catch {
      setSaved(saved);
      toast.error(t('actionFailed'));
    } finally {
      setBusy(false);
    }
  }

  return { saved, toggle };
}
