import { Statements } from '@/components/money/statements';
import { businessDay } from '@/lib/money-day';
import { requirePagePermission } from '@/lib/page-guard';
import { loadStatements } from '@/lib/statements-data';

export default async function StatementsPage({ searchParams }: { searchParams: Promise<{ day?: string; partner?: string }> }) {
  const { session, m } = await requirePagePermission('payouts.view');
  const sp = await searchParams;
  const data = await loadStatements(m, session.user.id, sp.day, sp.partner);
  // Sans partenaire choisi : le premier de la liste s'affiche.
  const shown = data.selected || !data.summaries[0] ? data : await loadStatements(m, session.user.id, sp.day, data.summaries[0].partnerId);
  return <Statements data={shown} today={businessDay(m.agency.timezone).day} now={new Date().toISOString()} />;
}
