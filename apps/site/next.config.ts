import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// Le site a son propre .env (déployé sur Hostinger, jamais avec les secrets du VPS).
const localEnv = new URL('./.env', import.meta.url);
if (existsSync(localEnv)) process.loadEnvFile(localEnv);

const storage = process.env.NEON_STORAGE_PUBLIC_URL ? new URL(process.env.NEON_STORAGE_PUBLIC_URL).origin : '';

// CSP : les pixels publicitaires ne sont chargés qu'après consentement (lib/pixels.ts) ; leurs domaines
// sont listés ici pour que le chargement soit possible, pas automatique.
const pixelHosts = [
  'https://connect.facebook.net',
  'https://analytics.tiktok.com',
  'https://sc-static.net',
  'https://snap.licdn.com',
  'https://www.googletagmanager.com',
];
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com ${pixelHosts.join(' ')}${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${storage} https://www.facebook.com https://analytics.tiktok.com https://tr.snapchat.com https://px.ads.linkedin.com https://www.google-analytics.com https://www.googletagmanager.com`,
  "font-src 'self'",
  `connect-src 'self' https://challenges.cloudflare.com https://*.facebook.com https://*.tiktok.com https://*.snapchat.com https://*.linkedin.com https://*.google-analytics.com https://*.googletagmanager.com`,
  'frame-src https://challenges.cloudflare.com https://www.googletagmanager.com',
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const config: NextConfig = {
  output: 'standalone',
  // Build autonome : embarque les paquets du monorepo utilisés (core, ui) dans .next/standalone.
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  transpilePackages: ['@koeda/core', '@koeda/ui'],
  poweredByHeader: false,
  compress: true,
  allowedDevOrigins: ['127.0.0.1', '::1'],
  images: { formats: ['image/avif', 'image/webp'], remotePatterns: storage ? [new URL(`${storage}/**`)] : [] },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/blog/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Cache-Control', value: 'no-store' }] },
      // Aperçu d'article affiché dans l'éditeur (même origine) : seule page de l'admin intégrable en cadre.
      { source: '/blog/admin/apercu/:path*', headers: [{ key: 'Content-Security-Policy', value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};

export default config;
