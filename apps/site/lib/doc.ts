// Document d'article (JSON de l'éditeur Tiptap). Fonctions pures, partagées par l'éditeur (navigateur) et le serveur.
export type Mark = { type: string; attrs?: Record<string, unknown> };
export type DocNode = { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; text?: string; marks?: Mark[] };

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export function textOf(n: DocNode | undefined): string {
  if (!n) return '';
  if (n.type === 'text') return n.text ?? '';
  return (n.content ?? []).map(textOf).join(n.type === 'paragraph' || n.type === 'heading' ? '' : ' ');
}

export function walk(n: DocNode, cb: (n: DocNode) => void) {
  cb(n);
  n.content?.forEach((c) => walk(c, cb));
}

/** Titres H2/H3 avec identifiants stables (sommaire et ancres). */
export function headings(doc: DocNode) {
  const out: { level: 2 | 3; text: string; id: string }[] = [];
  const seen = new Map<string, number>();
  walk(doc, (n) => {
    const level = n.attrs?.level;
    if (n.type === 'heading' && (level === 2 || level === 3)) {
      const text = textOf(n).trim();
      let id = slugify(text) || 'section';
      const k = seen.get(id) ?? 0;
      seen.set(id, k + 1);
      if (k) id = `${id}-${k + 1}`;
      out.push({ level, text, id });
    }
  });
  return out;
}

export function plainText(doc: DocNode) {
  const parts: string[] = [];
  walk(doc, (n) => {
    if (['paragraph', 'heading', 'listItem', 'blockquote', 'tableCell', 'tableHeader', 'codeBlock'].includes(n.type)) parts.push(textOf(n));
  });
  return parts.join('\n').replace(/\s+\n/g, '\n').trim();
}

export const wordCount = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

export function links(doc: DocNode) {
  const out: string[] = [];
  walk(doc, (n) => n.marks?.forEach((m) => m.type === 'link' && typeof m.attrs?.href === 'string' && out.push(m.attrs.href)));
  return out;
}

export function images(doc: DocNode) {
  const out: { src: string; alt: string; mediaId?: string }[] = [];
  walk(doc, (n) => n.type === 'image' && out.push({ src: String(n.attrs?.src ?? ''), alt: String(n.attrs?.alt ?? ''), mediaId: n.attrs?.mediaId as string | undefined }));
  return out;
}

/** Adresses autorisées dans un lien d'article : http(s), mailto, tel, ancres et chemins relatifs. Jamais javascript:. */
export function safeHref(href: unknown): string | null {
  if (typeof href !== 'string') return null;
  const h = href.trim();
  if (/^(https?:|mailto:|tel:)/i.test(h) || /^[/#?]/.test(h)) return h.replace(/[\u0000-\u001f]/g, '');
  return null;
}
