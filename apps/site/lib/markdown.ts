// Articles rédigés en Markdown simplifié (content/articles) → JSON de l'éditeur. Utilisé par scripts/import-articles.ts.
import type { DocNode, Mark } from './doc';

export type Faq = { question: string; answer: string };

/** Texte en ligne : **gras**, *italique*, [lien](adresse). */
export function inline(src: string): DocNode[] {
  const out: DocNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  const push = (text: string, marks?: Mark[]) => text && out.push(marks ? { type: 'text', text, marks } : { type: 'text', text });
  for (const m of src.matchAll(re)) {
    push(src.slice(last, m.index));
    if (m[1]) push(m[1], [{ type: 'bold' }]);
    else if (m[2]) push(m[2], [{ type: 'italic' }]);
    else push(m[3]!, [{ type: 'link', attrs: { href: m[4] } }]);
    last = m.index! + m[0].length;
  }
  push(src.slice(last));
  return out;
}

const para = (t: string): DocNode => ({ type: 'paragraph', content: inline(t) });

/** Blocs : ## / ### titres, listes - et 1., > [!tip|info|warn] encadré, [[cta:signup|whatsapp|apk|simulator|texte]]. */
export function toDoc(md: string): DocNode {
  const content: DocNode[] = [];
  const blocks = md.trim().split(/\n\s*\n/);
  for (const raw of blocks) {
    const b = raw.trim();
    const h = /^(#{2,3})\s+(.+)$/.exec(b);
    const cta = /^\[\[cta:(signup|whatsapp|apk|simulator)(?:\|(.+))?\]\]$/.exec(b);
    if (h) content.push({ type: 'heading', attrs: { level: h[1]!.length }, content: inline(h[2]!) });
    else if (cta) content.push({ type: 'cta', attrs: { kind: cta[1], label: cta[2] ?? '' } });
    else if (b.startsWith('>')) {
      const lines = b.split('\n').map((l) => l.replace(/^>\s?/, ''));
      const v = /^\[!(tip|info|warn)\]\s*/.exec(lines[0]!);
      if (v) lines[0] = lines[0]!.slice(v[0].length);
      content.push({ type: 'callout', attrs: { variant: v?.[1] ?? 'info' }, content: lines.filter(Boolean).map(para) });
    } else if (/^(-|\d+\.)\s/.test(b)) {
      const ordered = /^\d+\./.test(b);
      const items = b.split('\n').map((l) => l.replace(/^(-|\d+\.)\s+/, ''));
      content.push({ type: ordered ? 'orderedList' : 'bulletList', content: items.map((t) => ({ type: 'listItem', content: [para(t)] })) });
    } else content.push(para(b.replace(/\n/g, ' ')));
  }
  return { type: 'doc', content };
}

/** En-tête « clé: valeur », corps, puis FAQ tirée de la dernière section « ## Questions fréquentes » (### question). */
export function parseArticle(file: string) {
  const m = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(file);
  if (!m) throw new Error('En-tête manquant');
  const front: Record<string, string> = {};
  for (const line of m[1]!.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) front[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  let body = m[2]!;
  const faq: Faq[] = [];
  const at = body.search(/^## Questions fréquentes\s*$/m);
  if (at >= 0) {
    for (const q of body.slice(at).split(/^### /m).slice(1)) {
      const [question, ...rest] = q.split('\n');
      faq.push({ question: question!.trim(), answer: rest.join(' ').replace(/\s+/g, ' ').trim() });
    }
    body = body.slice(0, at);
  }
  for (const k of ['title', 'slug', 'category', 'keyword', 'seoTitle', 'seoDescription', 'excerpt', 'coverAlt']) if (!front[k]) throw new Error(`Champ manquant : ${k}`);
  return { front, doc: toDoc(body), faq };
}
