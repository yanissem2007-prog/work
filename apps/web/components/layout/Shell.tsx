'use client';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { useAuthHydrated } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';
import { AppShell } from './AppShell';
import { RestoreSession } from './RestoreSession';

/** Members get the app; visitors reading a job or a profile get the public site around it. */
export function Shell({ member, children }: { member: boolean; children: React.ReactNode }) {
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const hydrated = useAuthHydrated();
  if (member && hydrated && !signedIn) return <RestoreSession />;
  if (member || signedIn) return <AppShell>{children}</AppShell>;
  return (
    <div className="min-h-dvh bg-bg">
      <SiteHeader />
      <main className="mx-auto min-h-[70dvh] max-w-[1120px] px-4 py-8 sm:px-8">{children}</main>
      <SiteFooter />
    </div>
  );
}
