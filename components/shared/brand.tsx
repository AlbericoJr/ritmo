'use client';

import { Activity } from 'lucide-react';
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`brand ${light ? 'brand-light' : ''}`}>
      <span className="brand-icon">
        <Activity size={23} strokeWidth={2.6} />
      </span>
      <span>
        ritmo<span className="brand-dot">.</span>
      </span>
    </div>
  );
}
