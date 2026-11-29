import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{apps,packages}/*/src/**/*.test.ts', '{apps,packages}/*/lib/**/*.test.ts'],
    env: loadEnv('', process.cwd(), ''), // .env local ; en CI, les variables viennent du runner
    // Les tests de base partagent une seule base locale : un fichier à la fois.
    fileParallelism: false,
  },
});
