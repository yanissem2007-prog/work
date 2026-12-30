'use client';
import { useEffect, useRef, useState } from 'react';
import type { Cv } from '@work/types';
import { TEMPLATES_MAP } from './templates';

/** A4 at 96 dpi. */
const PAGE = { width: 794, height: 1123 };

/** The real first page of a CV, scaled to the width available. */
export function CvThumbnail({ cv }: { cv: Cv }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0);
  const Template = TEMPLATES_MAP[cv.template];

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden
      className="pointer-events-none relative block aspect-[794/1123] overflow-hidden bg-white"
    >
      <span
        className="absolute left-0 top-0 block origin-top-left text-start"
        style={{ width: PAGE.width, height: PAGE.height, transform: `scale(${scale})` }}
      >
        <Template cv={cv} />
      </span>
    </span>
  );
}
