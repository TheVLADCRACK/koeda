// Périodes des statistiques (CDC § 8.10.2), en dates locales AAAA-MM-JJ.

export type Period = 'day' | 'week' | 'month' | 'year';

const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Bornes d'une période (jour, semaine du lundi, mois, année) et de la période précédente, en dates locales. */
export function periodRange(period: Period, anchor: string) {
  const [y, m] = anchor.split('-').map(Number) as [number, number];
  if (period === 'day') return { from: anchor, to: shift(anchor, 1), prevFrom: shift(anchor, -1) };
  if (period === 'week') {
    const dow = (new Date(`${anchor}T12:00:00Z`).getUTCDay() + 6) % 7; // lundi = 0
    const from = shift(anchor, -dow);
    return { from, to: shift(from, 7), prevFrom: shift(from, -7) };
  }
  if (period === 'month') {
    const from = `${y}-${String(m).padStart(2, '0')}-01`;
    const to = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const prevFrom = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
    return { from, to, prevFrom };
  }
  return { from: `${y}-01-01`, to: `${y + 1}-01-01`, prevFrom: `${y - 1}-01-01` };
}

