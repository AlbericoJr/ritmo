'use client';
import { Activity } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="loading-state" role="status">
      <span className="brand-icon loading-mark" aria-hidden="true">
        <Activity size={34} strokeWidth={2.6} />
        <Activity className="loading-trace" size={34} strokeWidth={2.6} />
      </span>
      <p>Preparando seu espaço…</p>
    </div>
  );
}
