'use client';

import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { useRef } from 'react';

// Contained milestone celebration: a short burst of leaves in the growth
// palette (green + amber), rising from the bottom of the screen and fading.
// Fired only when the day closes at 100% — never on an ordinary check-in.
// Decorative only: aria-hidden, pointer-events none, and it renders nothing
// at all for reduced-motion users (the toast already carries the news).
const LEAVES = [
  'var(--accent)',
  'var(--amber-fill)',
  'var(--map-3)',
  'var(--map-2)',
  'var(--accent)',
  'var(--amber-fill)',
  'var(--map-4)',
  'var(--map-2)',
  'var(--accent)',
  'var(--amber-fill)',
  'var(--map-3)',
  'var(--map-2)',
  'var(--accent)',
  'var(--amber-fill)',
];

export function Celebration({ burstKey, onDone }: { burstKey: number; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!burstKey || prefersReducedMotion()) return;
      const leaves = root.current?.querySelectorAll('.celebration-leaf');
      if (!leaves?.length) return;
      gsap.fromTo(
        leaves,
        { x: 0, y: 0, opacity: 0, scale: 0.6, rotation: 0 },
        {
          x: (index: number) => (index - (leaves.length - 1) / 2) * 34,
          y: (index: number) => -190 - (index % 4) * 42,
          opacity: 1,
          scale: 1,
          rotation: (index: number) => (index % 2 ? 140 : -140),
          duration: 0.85,
          ease: 'power2.out',
          stagger: 0.018,
          onComplete: () => {
            gsap.to(leaves, {
              opacity: 0,
              y: '-=36',
              duration: 0.4,
              ease: 'power1.in',
              onComplete: onDone,
            });
          },
        },
      );
    },
    { scope: root, dependencies: [burstKey] },
  );

  if (!burstKey || prefersReducedMotion()) return null;
  return (
    <div className="celebration" ref={root} aria-hidden="true">
      {LEAVES.map((color, index) => (
        <span key={index} className="celebration-leaf" style={{ background: color }} />
      ))}
    </div>
  );
}
