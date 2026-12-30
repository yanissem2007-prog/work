import { cookies } from 'next/headers';
import { Shell } from '@/components/layout/Shell';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  // Same hint as the middleware: it only picks the frame, the API checks access.
  const member = jar.has('work_auth') || jar.has('work_rt');
  return <Shell member={member}>{children}</Shell>;
}
