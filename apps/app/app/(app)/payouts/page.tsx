import { can } from '@koeda/core';
import { Payouts } from '@/components/money/payouts';
import { requirePagePermission } from '@/lib/page-guard';
import { loadPayouts } from '@/lib/payouts-data';

export default async function PayoutsPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { session, m, actor } = await requirePagePermission('payouts.view');
  const { partner } = await searchParams;
  return <Payouts data={await loadPayouts(m, session.user.id, partner)} rights={{ record: can(actor, 'payouts.record'), dispute: can(actor, 'payouts.dispute') }} />;
}
