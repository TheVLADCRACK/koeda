import { CashDay } from '@/components/money/cash-day';
import { loadCashDay } from '@/lib/cash-data';
import { businessDay } from '@/lib/money-day';
import { requirePagePermission } from '@/lib/page-guard';

export default async function CashPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { session, m } = await requirePagePermission('cash.view');
  const { day } = await searchParams;
  return <CashDay data={await loadCashDay(m, session.user.id, day)} today={businessDay(m.agency.timezone).day} />;
}
