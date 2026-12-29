import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';

function buildCsp(isDev: boolean): string {
  const connectSources = new Set(["'self'", 'https://*.supabase.co', 'wss://*.supabase.co']);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (supabaseUrl) {
    try {
      const origin = new URL(supabaseUrl).origin;
      connectSources.add(origin);
      connectSources.add(origin.replace(/^http/, 'ws'));
    } catch {
      /* Ignore malformed env URL during non-production checks. */
    }
  }
  const scriptSrc = isDev ? "'self' 'unsafe-inline' 'unsafe-eval'" : "'self' 'unsafe-inline'";
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${[...connectSources].join(' ')}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']
      .filter((name) => !process.env[name]?.trim());

    const localDemoPreview = process.env.VERCEL_ENV === 'preview' && missing.length === 2;
    if (missing.length && !localDemoPreview) {
      throw new Error(`Configure as variáveis do Supabase antes do build: ${missing.join(', ')}.`);
    }
  }

  const isDev = phase === PHASE_DEVELOPMENT_SERVER;
  const securityHeaders = [
    { key: 'Content-Security-Policy', value: buildCsp(isDev) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
  ];

  return {
    async headers() {
      return [
        {
          source: '/:path*',
          headers: securityHeaders,
        },
      ];
    },
  };
}
