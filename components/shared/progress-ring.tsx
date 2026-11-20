'use client';

import { type CSSProperties } from 'react';
export function ProgressRing({ percent, size = 56 }: { percent: number; size?: number }) {
  return (
    <div
      className="progress-ring"
      style={
        {
          '--progress': `${Math.max(0, Math.min(100, percent))}%`,
          width: size,
          height: size,
        } as CSSProperties
      }
    >
      <span>
        {percent}
        <small>%</small>
      </span>
    </div>
  );
}
