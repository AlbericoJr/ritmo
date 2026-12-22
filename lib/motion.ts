'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

// Registered once, client-side only: every animation in the app runs inside
// useGSAP (scope + automatic cleanup on unmount or dependency change).
gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };

// Motion is seasoning, never information: whoever asked the system for less
// movement gets the final state immediately, with no tween created at all.
export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// Short scale pop for the check-in moment: feedback that the tap landed,
// back to rest in under a third of a second. Transform only.
export function popIn(target: Element | null) {
  if (!target || prefersReducedMotion()) return;
  gsap.fromTo(
    target,
    { scale: 1 },
    { scale: 1.16, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 1, clearProps: 'transform' },
  );
}

// Single pulse for a streak milestone flame: rare by design (7/30/100 days).
export function milestonePulse(target: Element | null) {
  if (!target || prefersReducedMotion()) return;
  gsap.fromTo(
    target,
    { scale: 1 },
    { scale: 1.45, duration: 0.22, ease: 'power2.out', yoyo: true, repeat: 1, clearProps: 'transform' },
  );
}
