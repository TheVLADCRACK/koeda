// Avant dev et build : reprend les logos SVG de packages/ui (source unique) pour le site.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const brand = new URL('../../../packages/ui/assets/brand/', import.meta.url);
const read = (f) => readFileSync(new URL(f, brand), 'utf8').replace(/<\?xml[^>]*>/, '').trim();

writeFileSync(
  new URL('../components/ui/brand-svg.ts', import.meta.url),
  `// Fichier généré par scripts/prepare.mjs, ne pas modifier.\nexport const LOCKUP = ${JSON.stringify(read('koeda-lockup.svg'))};\nexport const ICON = ${JSON.stringify(read('koeda-icon.svg'))};\n`,
);
copyFileSync(new URL('favicons/favicon-site.svg', brand), new URL('../app/icon.svg', import.meta.url));
mkdirSync(new URL('../public/brand/', import.meta.url), { recursive: true });
for (const f of ['koeda-icon-brand.svg', 'koeda-lockup-brand.svg', 'koeda-lockup.svg', 'koeda-icon.svg']) copyFileSync(new URL(f, brand), new URL(`../public/brand/${f}`, import.meta.url));
console.log('Logos du site prêts');
