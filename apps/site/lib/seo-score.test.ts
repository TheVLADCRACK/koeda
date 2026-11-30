import { describe, expect, it } from 'vitest';
import { headings, safeHref, type DocNode } from './doc';
import { readability, seoChecks, seoScore } from './seo-score';

const p = (t: string): DocNode => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
const h2 = (t: string): DocNode => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: t }] });
const link = (t: string, href: string): DocNode => ({ type: 'paragraph', content: [{ type: 'text', text: t, marks: [{ type: 'link', attrs: { href } }] }] });

describe('seoChecks', () => {
  it('détecte un article complet', () => {
    const body = Array.from({ length: 95 }, () => 'Le cash des livreurs se suit chaque soir avec méthode et rigueur.').join(' ');
    const content: DocNode = {
      type: 'doc',
      content: [
        p('Le cash des livreurs est le sujet de cet article.'), h2('Suivre le cash des livreurs'), p(body), h2('Méthode'), h2('Outils'),
        link('voir', '/blog/a'), link('voir', '/blog/b'), link('voir', '/tarifs'), { type: 'cta', attrs: { kind: 'signup' } },
        { type: 'image', attrs: { src: '/x.webp', alt: 'Un livreur à moto à Douala' } },
      ],
    };
    const checks = seoChecks({
      title: 'Suivre le cash des livreurs : la méthode simple', excerpt: '', slug: 'suivre-cash-des-livreurs',
      focusKeyword: 'cash des livreurs', seoTitle: '', seoDescription: 'x'.repeat(130), content, faqCount: 2, hasCover: true, siteHost: 'koeda.nerix.site',
    });
    const failed = checks.filter((c) => !c.ok).map((c) => c.id);
    expect(failed).toEqual(['stuffing']); // le texte répété en boucle est volontairement bourré
    expect(seoScore(checks)).toBe(93);
  });
});

describe('doc', () => {
  it('numérote les titres identiques et filtre les liens dangereux', () => {
    expect(headings({ type: 'doc', content: [h2('Étapes'), h2('Étapes')] }).map((h) => h.id)).toEqual(['etapes', 'etapes-2']);
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('https://koeda.nerix.site')).toBe('https://koeda.nerix.site');
    expect(safeHref('/tarifs')).toBe('/tarifs');
  });
  it('signale les phrases trop longues', () => {
    const long = Array.from({ length: 35 }, () => 'mot').join(' ') + '.';
    expect(readability({ type: 'doc', content: [p(long)] }).long).toBe(1);
  });
});
