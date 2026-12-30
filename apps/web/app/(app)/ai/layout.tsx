import { StudioNav } from '@/components/ai/StudioNav';

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StudioNav />
      {children}
    </>
  );
}
