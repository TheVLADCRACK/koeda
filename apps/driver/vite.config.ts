import { defineConfig } from 'vite';

// App livreur : couche web statique embarquée dans l'APK (Capacitor). En développement, /api passe au back-office local.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2020', cssCodeSplit: false, assetsInlineLimit: 0 },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
