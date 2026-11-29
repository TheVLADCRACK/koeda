import { can } from '@koeda/core';
import { Dashboard } from '@/components/dashboard/dashboard';
import { loadDashboard } from '@/lib/dashboard-data';
import { currencyDecimals } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

/** Tableau de bord du jour (A-12), première page du propriétaire. */
export default async function DashboardPage() {
  const { session, m, actor } = await requirePagePermission('orders.view');
  const data = await loadDashboard(m, session.user.id, { finance: can(actor, 'reports.finance'), cash: can(actor, 'cash.view') });
  return <Dashboard data={data} name={session.user.firstName || session.user.name} decimals={await currencyDecimals(m.agency.currencyCode)} canCreate={can(actor, 'orders.create')} />;
}
