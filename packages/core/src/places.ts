// Reconnaissance tolérante des quartiers (CDC § 8.1.1) : « biyem », « biyemassi », « Biyem Assi » → « Biyem-Assi ».

/** Forme de comparaison : minuscules, sans accents, sans espaces ni ponctuation. */
export function normalizePlace(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function distance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length]!;
}

/**
 * Meilleur quartier connu pour une saisie, ou null. Exact d'abord, puis début de nom (4 lettres au moins),
 * puis faute de frappe (1 lettre jusqu'à 8 caractères, 2 au-delà).
 */
export function matchPlace<T extends { normalized: string }>(input: string, places: readonly T[]): T | null {
  const q = normalizePlace(input);
  if (q.length < 3) return null;
  const exact = places.find((p) => p.normalized === q);
  if (exact) return exact;
  if (q.length >= 4) {
    const prefix = places.filter((p) => p.normalized.startsWith(q));
    if (prefix.length === 1) return prefix[0]!;
  }
  const tolerance = q.length >= 9 ? 2 : q.length >= 5 ? 1 : 0;
  let best: T | null = null;
  let bestScore = tolerance + 1;
  for (const p of places) {
    const d = distance(q, p.normalized);
    if (d < bestScore) {
      best = p;
      bestScore = d;
    }
  }
  return best;
}
