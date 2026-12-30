import { Logo } from '@/components/brand/Plate';

export default function Loading() {
  return (
    <div className="fixed inset-0 z-[150] grid place-items-center bg-bg">
      <Logo className="h-14 rounded-lg border-[3px] px-4 text-[2.6rem]" />
    </div>
  );
}
