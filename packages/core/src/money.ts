// Montants en unités mineures (CDC § 6.2) : on tape 16000, on lit « 16 000 FCFA » ou « ₦16,000 ».

/**
 * Montant saisi → unités mineures. Séparateurs parasites ignorés (« 12. 9 00 » = 12 900) pour les devises sans
 * décimales ; pour les autres, le dernier séparateur suivi d'un ou deux chiffres est la virgule décimale.
 * « 13k » = 13 000. Renvoie null si aucun chiffre.
 */
export function parseAmount(input: string, decimals: number): number | null {
  const text = input.toLowerCase().replace(/\s+/g, ' ').trim();
  const k = /^\D*([\d][\d\s.,]*)\s*k\b/.exec(text);
  if (k) {
    const n = Number(k[1]!.replace(/[\s.,]/g, ''));
    return Number.isFinite(n) ? n * 1000 * 10 ** decimals : null;
  }
  const raw = text.match(/\d[\d\s.,]*/)?.[0]?.trim();
  if (!raw) return null;
  if (decimals === 0) return Number(raw.replace(/\D/g, ''));
  const m = /^(.*?)[.,](\d{1,2})$/.exec(raw.replace(/\s/g, ''));
  const whole = Number((m ? m[1]! : raw).replace(/\D/g, '') || '0');
  const frac = m ? Number(m[2]!.padEnd(decimals, '0').slice(0, decimals)) : 0;
  return whole * 10 ** decimals + frac;
}

export function formatMoney(minor: number, currency: string, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(minor / 10 ** decimals || 0); // « || 0 » : jamais « -0 F » (zéro négatif d'une soustraction)
}

/** Montant mineur → texte à éditer dans un champ (sans symbole). */
export function amountInput(minor: number, decimals: number): string {
  return decimals === 0 ? String(minor) : (minor / 10 ** decimals).toFixed(decimals);
}
