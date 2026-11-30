// Score SEO d'un article : liste de contrôle en direct (éditeur) et score enregistré (tableau des articles).
import { headings, images, links, plainText, wordCount, slugify, walk, type DocNode } from './doc';

export type SeoInput = {
  title: string; excerpt: string; slug: string; focusKeyword: string; seoTitle: string; seoDescription: string;
  content: DocNode; faqCount: number; hasCover: boolean; siteHost: string;
};
export type Check = { id: string; label: string; ok: boolean; hint?: string };

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function seoChecks(i: SeoInput): Check[] {
  const kw = norm(i.focusKeyword.trim());
  const text = plainText(i.content);
  const words = wordCount(text);
  const hs = headings(i.content);
  const h2 = hs.filter((h) => h.level === 2);
  const firstPara = (() => {
    let p = '';
    walk(i.content, (n) => { if (!p && n.type === 'paragraph') p = n.content?.map((c) => c.text ?? '').join('') ?? ''; });
    return norm(`${i.excerpt} ${p}`);
  })();
  const internal = links(i.content).filter((h) => h.startsWith('/') || h.includes(i.siteHost)).length;
  let cta = false;
  walk(i.content, (n) => { if (n.type === 'cta') cta = true; });
  const imgs = images(i.content);
  const seoTitle = i.seoTitle || i.title;
  const density = kw && words ? (norm(text).split(kw).length - 1) / (words / 100) : 0;

  return [
    { id: 'kw', label: 'Mot-clé principal défini', ok: kw.length > 1 },
    { id: 'kw-title', label: 'Mot-clé dans le titre', ok: !!kw && norm(seoTitle).includes(kw) },
    { id: 'kw-intro', label: "Mot-clé dans l'introduction", ok: !!kw && firstPara.includes(kw) },
    { id: 'kw-h2', label: 'Mot-clé dans au moins un H2', ok: !!kw && h2.some((h) => norm(h.text).includes(kw)) },
    { id: 'kw-slug', label: "Mot-clé dans l'adresse", ok: !!kw && i.slug.includes(slugify(i.focusKeyword)) },
    { id: 'title-len', label: 'Titre SEO de 30 à 60 caractères', ok: seoTitle.length >= 30 && seoTitle.length <= 60, hint: `${seoTitle.length} caractères` },
    { id: 'desc-len', label: 'Méta-description de 110 à 155 caractères', ok: i.seoDescription.length >= 110 && i.seoDescription.length <= 155, hint: `${i.seoDescription.length} caractères` },
    { id: 'words', label: 'Au moins 900 mots', ok: words >= 900, hint: `${words} mots` },
    { id: 'h2', label: 'Au moins 3 H2', ok: h2.length >= 3, hint: `${h2.length} H2` },
    { id: 'internal', label: 'Au moins 3 liens internes', ok: internal >= 3, hint: `${internal} lien(s)` },
    { id: 'cta', label: "Un bloc d'appel à l'action", ok: cta },
    { id: 'alt', label: 'Texte alternatif sur toutes les images', ok: imgs.every((m) => m.alt.trim().length > 3) },
    { id: 'faq', label: 'FAQ de 2 questions ou plus', ok: i.faqCount >= 2 },
    { id: 'cover', label: 'Image de couverture', ok: i.hasCover },
    { id: 'stuffing', label: 'Pas de bourrage de mots-clés', ok: density <= 2.5, hint: kw ? `${density.toFixed(1)} % du texte` : undefined },
  ];
}

export const seoScore = (checks: Check[]) => Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

/** Lisibilité : phrases trop longues, paragraphes trop denses, voix passive fréquente. */
export function readability(doc: DocNode) {
  const paras: string[] = [];
  walk(doc, (n) => { if (n.type === 'paragraph') paras.push(n.content?.map((c) => c.text ?? '').join('') ?? ''); });
  const sentences = paras.join(' ').split(/(?<=[.!?…])\s+/).filter((s) => s.trim().length > 0);
  const long = sentences.filter((s) => s.split(/\s+/).length > 28);
  const dense = paras.filter((p) => p.split(/\s+/).length > 120);
  const passive = sentences.filter((s) => /\b(est|sont|a été|ont été|était|étaient|sera|seront)\s+\p{L}+(é|ée|és|ées|i|is|ie|ies|u|us|ue|ues)\b/iu.test(s));
  return {
    sentences: sentences.length,
    long: long.length,
    dense: dense.length,
    passivePercent: sentences.length ? Math.round((passive.length / sentences.length) * 100) : 0,
    longExamples: long.slice(0, 3).map((s) => s.slice(0, 140)),
  };
}
