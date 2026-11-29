// Configuration commune des packages ; chaque app Next.js a la sienne.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/.next/**', '**/migrations/**', 'maquettes/**', 'Exemples interfaces/**'] },
  ...tseslint.configs.recommended,
  { rules: { 'no-empty': ['error', { allowEmptyCatch: false }] } },
);
