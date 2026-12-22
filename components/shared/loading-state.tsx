'use client';
import { Sprout } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="loading-state" role="status">
      <span className="brand-icon loading-mark" aria-hidden="true">
        <Sprout size={34} strokeWidth={2.2} />
        <Sprout className="loading-trace" size={34} strokeWidth={2.2} />
      </span>
      <p>Preparando seu espaço…</p>
    </div>
  );
}
