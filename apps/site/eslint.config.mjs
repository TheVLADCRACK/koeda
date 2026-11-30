import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { 'no-empty': ['error', { allowEmptyCatch: false }] } },
  // Images servies par Neon Object Storage en WebP aux bonnes tailles (srcset) : pas d'optimiseur d'images sur le serveur.
  { rules: { '@next/next/no-img-element': 'off' } },
  globalIgnores(['.next/**', 'next-env.d.ts']),
]);
