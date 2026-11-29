import { StatsView } from '@/components/stats/stats-view';
import { env } from '@/lib/env';
import { requirePagePermission } from '@/lib/page-guard';
import { loadStats } from '@/lib/stats-data';

const PERIODS = ['day', 'week', 'month', 'year'] as const;

/** Statistiques (A-44) : réservées au droit « Chiffres financiers ». */
export default async function StatsPage({ searchParams }: { searchParams: Promise<{ period?: string; anchor?: string }> }) {
  const { session, m } = await requirePagePermission('reports.finance');
  const sp = await searchParams;
  const period = PERIODS.find((p) => p === sp.period) ?? 'month';
  return <StatsView data={await loadStats(m, session.user.id, period, sp.anchor)} agency={m.agency.name} siteUrl={env().PUBLIC_SITE_URL ?? null} />;
}
