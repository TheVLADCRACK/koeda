// Analyseur des bons de commande WhatsApp (CDC § 8.3.2, annexe C). Règles et dictionnaires, sans I/O.
import { parseAmount } from './money.ts';
import { checkPhone } from './phone.ts';

export type FieldState = 'ok' | 'uncertain' | 'missing';
export type Parsed<T> = { value: T; state: FieldState; raw?: string };

export type ParsedOrder = {
  quantity: Parsed<number>;
  product: Parsed<string>;
  amount: Parsed<number | null>; // unités mineures
  hour: Parsed<number | null>; // heure pleine 0–23, ou null si non renseignée
  place: Parsed<string>;
  phone: Parsed<string>; // E.164 si reconnu, sinon le texte brut
  partner: string | null; // nom d'un partenaire connu cité dans le message
};

type Field = 'quantity' | 'product' | 'amount' | 'hour' | 'place' | 'phone';

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Étiquettes reconnues, de la plus longue à la plus courte (« montant total » avant « montant »).
const LABELS: [string, Field][] = (
  [
    ['nombre de commandes', 'quantity'],
    ['nombre de commande', 'quantity'],
    ['nombre d articles', 'quantity'],
    ['quantite', 'quantity'],
    ['qte', 'quantity'],
    ['produits', 'product'],
    ['produit', 'product'],
    ['articles', 'product'],
    ['article', 'product'],
    ['montant total', 'amount'],
    ['montant a payer', 'amount'],
    ['montant', 'amount'],
    ['prix total', 'amount'],
    ['prix', 'amount'],
    ['total', 'amount'],
    ['heure de livraison', 'hour'],
    ['heure', 'hour'],
    ['lieu de livraison', 'place'],
    ['adresse de livraison', 'place'],
    ['lieu', 'place'],
    ['quartier', 'place'],
    ['adresse', 'place'],
    ['localisation', 'place'],
    ['numero de telephone', 'phone'],
    ['telephone', 'phone'],
    ['numero', 'phone'],
    ['contact', 'phone'],
    ['tel', 'phone'],
  ] as [string, Field][]
).sort((a, b) => b[0].length - a[0].length);

function labelOf(rawLabel: string): Field | null {
  const l = fold(rawLabel).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return LABELS.find(([label]) => l === label || l.endsWith(` ${label}`))?.[1] ?? null;
}

/** Découpe en fiches : une étiquette déjà vue dans la fiche (« Nombre de commande », « Produit »…) ou deux lignes vides ouvrent la suivante. */
function blocks(text: string): Map<Field, string>[] {
  const result: Map<Field, string>[] = [];
  let current = new Map<Field, string>();
  let blank = 0;
  const flush = () => {
    if (current.size) result.push(current);
    current = new Map();
  };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (!line.trim()) {
      if (++blank >= 2) flush();
      continue;
    }
    blank = 0;
    const m = /^\s*[*_~•\-]*\s*([^:：]{1,40}?)\s*[*_]*\s*[:：]\s*(.*)$/.exec(line);
    if (!m) continue;
    const field = labelOf(m[1]!);
    if (!field) continue;
    if (current.has(field)) flush(); // une étiquette répétée ouvre la fiche suivante
    current.set(field, m[2]!.replace(/[*_~]/g, '').trim());
  }
  flush();
  return result;
}

const titleCase = (s: string) => s.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());

function parseHour(raw: string): Parsed<number | null> {
  if (!raw) return { value: null, state: 'ok' };
  const m = /(\d{1,2})\s*(?:h|:|heures?)\s*(\d{2})?/i.exec(raw) ?? /^\D*(\d{1,2})\D*$/.exec(raw);
  const h = m ? Number(m[1]) : NaN;
  if (!Number.isInteger(h) || h > 23) return { value: null, state: 'uncertain', raw };
  const minutes = m?.[2] ? Number(m[2]) : 0;
  // « 15h30 » : créneau de 15 h, signalé pour vérification (annexe C, cas 6).
  return { value: h, state: minutes ? 'uncertain' : 'ok', raw };
}

export function parseWhatsApp(
  text: string,
  options: { country: string; decimals: number; partners?: readonly string[] },
): ParsedOrder[] {
  const folded = fold(text);
  const partner = (options.partners ?? []).find((p) => p.trim().length >= 3 && folded.includes(fold(p))) ?? null;

  return blocks(text).map((b) => {
    const get = (f: Field) => b.get(f) ?? '';

    const qRaw = get('quantity');
    const q = Number(/\d+/.exec(qRaw)?.[0] ?? '1');
    const quantity: Parsed<number> = { value: q >= 1 && q <= 999 ? q : 1, state: qRaw && !(q >= 1 && q <= 999) ? 'uncertain' : 'ok', raw: qRaw };

    const product = get('product');
    const aRaw = get('amount');
    const amount = parseAmount(aRaw, options.decimals);
    const major = amount === null ? 0 : amount / 10 ** options.decimals;

    const pRaw = get('phone');
    const phone = checkPhone(pRaw, options.country);
    const place = get('place');

    return {
      quantity,
      product: { value: product, state: product ? 'ok' : 'missing' },
      amount: {
        value: amount,
        state: amount === null ? 'missing' : major < 100 || major > 5_000_000 ? 'uncertain' : 'ok',
        raw: aRaw,
      },
      hour: parseHour(get('hour')),
      place: { value: place ? titleCase(place) : '', state: place ? 'ok' : 'missing' },
      phone: phone.ok ? { value: phone.e164, state: 'ok', raw: pRaw } : { value: pRaw, state: pRaw ? 'uncertain' : 'missing', raw: pRaw },
      partner,
    };
  });
}
