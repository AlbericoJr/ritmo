import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']
      .filter((name) => !process.env[name]?.trim());

    const localDemoPreview = process.env.VERCEL_ENV === 'preview' && missing.length === 2;
    if (missing.length && !localDemoPreview) {
      throw new Error(`Configure as variáveis do Supabase antes do build: ${missing.join(', ')}.`);
    }
  }

  return {};
}
