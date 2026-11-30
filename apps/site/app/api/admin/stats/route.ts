import { adminOr401 } from '@/lib/admin';
import { articles, breakdown, daily, rangeOf, totals } from '@/lib/stats';

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');

// Export CSV (séparateur « ; », lisible par Excel en français), généré à la demande et jamais stocké.
export async function GET(req: Request) {
  if (!(await adminOr401(req.method))) return new Response('Non autorisé', { status: 401 });
  const u = new URL(req.url).searchParams;
  const r = rangeOf({ from: u.get('from') ?? undefined, to: u.get('to') ?? undefined, d: u.get('d') ?? undefined });
  const [t, days, sources, arts] = await Promise.all([totals(r), daily(r), breakdown(r, 'source', 50), articles(r)]);
  const out = [
    ['Période', r.from, r.to], [],
    ['Indicateur', 'Valeur'], ...Object.entries(t).map(([k, v]) => [k, v]), [],
    ['Jour', 'Visiteurs', 'Clics inscription'], ...days.map((d) => [d.day, d.visitors, d.signup_clicks]), [],
    ['Source', 'Visiteurs'], ...sources.map((s) => [s.k, s.v]), [],
    ['Article', 'Vues', 'Lecture moyenne (s)', 'Profondeur (%)', 'Clics inscription', 'Comptes créés'], ...arts.map((a) => [a.title, a.views, a.avg_s, a.depth, a.clicks, a.signups]),
  ];
  return new Response(`﻿${csv(out)}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="koeda-statistiques-${r.from}-${r.to}.csv"` } });
}
