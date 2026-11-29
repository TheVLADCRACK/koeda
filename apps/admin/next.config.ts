import { existsSync } from 'node:fs';
import type { NextConfig } from 'next';

// En local, le .env unique est à la racine du monorepo ; en production, Coolify fournit les variables.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// En-têtes de sécurité (SECURITY_AUDIT.md § S1) : aucun contenu tiers embarqué dans la console.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];

const config: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@koeda/core', '@koeda/db', '@koeda/ui'],
  poweredByHeader: false,
  // Développement seulement : la page reste utilisable par l'adresse IP si « localhost » est pris par un autre serveur.
  allowedDevOrigins: ['127.0.0.1', '::1'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
