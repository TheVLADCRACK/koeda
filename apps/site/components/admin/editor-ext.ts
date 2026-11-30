import { mergeAttributes, Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';

// Blocs propres à Koeda dans l'éditeur. Le rendu public (components/blog/post-body.tsx) les traite en liste blanche.
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'paragraph+',
  defining: true,
  addAttributes: () => ({ variant: { default: 'info', parseHTML: (el) => el.getAttribute('data-variant'), renderHTML: (a) => ({ 'data-variant': a.variant }) } }),
  parseHTML: () => [{ tag: 'aside[data-type="callout"]' }],
  renderHTML: ({ HTMLAttributes }) => ['aside', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0],
});

export const CTA_LABELS: Record<string, string> = {
  signup: 'Bloc : Créer mon compte',
  simulator: 'Bloc : Simulateur de pertes',
  whatsapp: 'Bloc : Écrire sur WhatsApp',
  apk: "Bloc : Télécharger l'app livreur",
};

export const Cta = Node.create({
  name: 'cta',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes: () => ({
    kind: { default: 'signup', parseHTML: (el) => el.getAttribute('data-kind'), renderHTML: (a) => ({ 'data-kind': a.kind }) },
    label: { default: '', parseHTML: (el) => el.getAttribute('data-label'), renderHTML: (a) => ({ 'data-label': a.label }) },
  }),
  parseHTML: () => [{ tag: 'div[data-type="cta"]' }],
  renderHTML: ({ HTMLAttributes, node }) => ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'cta' }), `${CTA_LABELS[node.attrs.kind as string] ?? 'Bloc'}${node.attrs.label ? ` — ${node.attrs.label}` : ''}`],
});

/** Image de la médiathèque : garde l'identifiant du média (tailles responsives au rendu) et le texte alternatif. */
export const MediaImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: { default: null, parseHTML: (el) => el.getAttribute('data-media'), renderHTML: (a) => (a.mediaId ? { 'data-media': a.mediaId } : {}) },
      caption: { default: null },
    };
  },
});
