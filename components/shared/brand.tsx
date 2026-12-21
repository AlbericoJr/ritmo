'use client';

import { Sprout } from 'lucide-react';
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`brand ${light ? 'brand-light' : ''}`}>
      <span className="brand-icon">
        <Sprout size={22} strokeWidth={2.2} />
      </span>
      <span>ritmo</span>
    </div>
  );
}
