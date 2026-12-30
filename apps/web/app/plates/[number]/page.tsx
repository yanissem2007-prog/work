import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/Plate';
import { BigPlate } from '@/components/plate/BigPlate';
import type { MemberPlate } from '@/lib/wilayas';

interface Owner {
  handle: string;
  name: string;
  headline?: string;
  number: string;
  plate: MemberPlate;
}

const UPSTREAM = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

async function findOwner(number: string): Promise<Owner | null> {
  const res = await fetch(`${UPSTREAM}/plates/${encodeURIComponent(number)}`, { next: { revalidate: 60 } });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Plate lookup failed: ${res.status}`);
  return ((await res.json()) as { data: Owner }).data;
}

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const owner = await findOwner((await params).number).catch(() => null);
  return owner ? { title: `${owner.number} · ${owner.name}`, description: owner.headline } : {};
}

/** Where a shared plate leads: the plate, whose it is, and how to get one. */
export default async function PublicPlatePage({ params }: Props) {
  const owner = await findOwner((await params).number);
  if (!owner) notFound();
  const t = await getTranslations('plate');

  return (
    <main className="flex min-h-dvh flex-col bg-plate-ink px-4 py-6 text-white sm:px-8">
      <Link href="/" aria-label="WORK" className="self-start">
        <Logo />
      </Link>
      <div className="mx-auto flex w-full max-w-[1500px] flex-1 flex-col justify-center gap-10 py-12">
        <BigPlate plate={owner.plate} />
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <h1 className="font-display text-[length:clamp(3rem,8vw,8rem)] leading-[0.88]">{owner.name}</h1>
            {owner.headline && <p className="mt-3 text-xl text-white/80">{owner.headline}</p>}
          </div>
          <div className="flex flex-wrap gap-3 text-xl font-semibold">
            <Link
              href={`/profile/${owner.handle}`}
              className="rounded-md border-2 border-white px-6 py-4 hover:bg-white hover:text-plate-ink"
            >
              {t('seeProfile')}
            </Link>
            <Link href="/#plate" className="rounded-md bg-plate px-6 py-4 text-plate-ink hover:opacity-90">
              {t('getMine')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
