import { formatPlate, type MemberPlate } from '@/lib/wilayas';
import { cn } from '@/lib/utils';

interface Props {
  /** Without a serial, faint zeros hold the place of the number. */
  plate: Omit<MemberPlate, 'serial'> & { serial?: number };
  tone?: 'yellow' | 'white';
  className?: string;
}

/** A full member plate, as wide as its container: 00042 126 31. */
export function BigPlate({ plate, tone = 'yellow', className }: Props) {
  const [serial, series, wilaya] = plate.serial
    ? formatPlate({ ...plate, serial: plate.serial }).split(' ')
    : ['00000', plate.series, plate.wilaya];

  return (
    <div dir="ltr" className={cn('[container-type:inline-size]', className)}>
      <p
        className={cn(
          'flex items-center justify-between rounded-[2.2cqw] border-[1.1cqw] border-plate-ink px-[4cqw] py-[1.8cqw] font-sign text-[16.6cqw] font-bold leading-[0.95] tabular-nums text-plate-ink',
          tone === 'yellow' ? 'bg-plate' : 'bg-white'
        )}
      >
        <span className={cn(!plate.serial && 'opacity-20')}>{serial}</span>
        <span>{series}</span>
        <span>{wilaya}</span>
      </p>
    </div>
  );
}

/** Series printed on plates issued today: private car (1), then the year. */
export const currentSeries = () => `1${String(new Date().getUTCFullYear()).slice(-2)}`;
