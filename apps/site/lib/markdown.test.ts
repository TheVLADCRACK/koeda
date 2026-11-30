import { describe, expect, it } from 'vitest';
import { inline, parseArticle, toDoc } from './markdown';

describe('markdown des articles', () => {
  it('reconnaît gras, italique et liens', () => {
    expect(inline('a **b** *c* [d](/tarifs) e')).toEqual([
      { type: 'text', text: 'a ' }, { type: 'text', text: 'b', marks: [{ type: 'bold' }] }, { type: 'text', text: ' ' },
      { type: 'text', text: 'c', marks: [{ type: 'italic' }] }, { type: 'text', text: ' ' },
      { type: 'text', text: 'd', marks: [{ type: 'link', attrs: { href: '/tarifs' } }] }, { type: 'text', text: ' e' },
    ]);
  });
  it('produit titres, listes, encadrés et appels à l\'action', () => {
    const d = toDoc('## Titre\n\n- un\n- deux\n\n1. a\n2. b\n\n> [!tip] Astuce\n\n[[cta:signup|Essayez]]\n\nTexte\nsuite');
    expect(d.content!.map((n) => n.type)).toEqual(['heading', 'bulletList', 'orderedList', 'callout', 'cta', 'paragraph']);
    expect(d.content![3]!.attrs).toEqual({ variant: 'tip' });
    expect(d.content![4]!.attrs).toEqual({ kind: 'signup', label: 'Essayez' });
    expect(d.content![5]!.content![0]!.text).toBe('Texte suite');
  });
  it('sépare l\'en-tête, le corps et la FAQ', () => {
    const head = ['title', 'slug', 'category', 'keyword', 'seoTitle', 'seoDescription', 'excerpt', 'coverAlt'].map((k) => `${k}: v ${k}`).join('\n');
    const a = parseArticle(`---\n${head}\nnotes: À vérifier : x\n---\nIntro\n\n## Questions fréquentes\n\n### Q1 ?\nR1\nsuite\n\n### Q2 ?\nR2\n`);
    expect(a.front.notes).toBe('À vérifier : x');
    expect(a.faq).toEqual([{ question: 'Q1 ?', answer: 'R1 suite' }, { question: 'Q2 ?', answer: 'R2' }]);
    expect(a.doc.content).toHaveLength(1);
    expect(() => parseArticle('---\ntitle: x\n---\n')).toThrow('Champ manquant');
  });
});
