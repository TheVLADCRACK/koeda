// Règles de commande (CDC § 8.3).

/** Numéro affiché : préfixe de l'agence + séquence sur 5 chiffres (« AWA-00001 »). */
export function formatOrderNumber(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(5, '0')}`;
}

/** Heure locale (0–23) d'un instant dans le fuseau de l'agence. */
export function localHour(date: Date, timeZone: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(date));
}

/**
 * Créneaux du jour encore proposés (CDC § 8.3.4) : heures pleines strictement après l'heure en cours,
 * dans la plage de l'agence (7 h – 18 h par défaut). À 13 h 05 → 14…18 ; après 18 h → aucun.
 */
export function remainingSlots(currentHour: number, start = 7, end = 18): number[] {
  const from = Math.max(start, currentHour + 1);
  return Array.from({ length: Math.max(0, end - from + 1) }, (_, i) => from + i);
}

/** Montant à confirmer (CDC § 8.3.1) : moins de 100 ou plus de 5 000 000, en unités principales. 0 est accepté (déjà payé). */
export function isUnusualAmount(minor: number, decimals: number): boolean {
  const major = minor / 10 ** decimals;
  return major !== 0 && (major < 100 || major > 5_000_000);
}
