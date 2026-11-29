import { Payroll } from '@/components/hr/payroll';
import { env } from '@/lib/env';
import { loadHr } from '@/lib/hr-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { session, m } = await requirePagePermission('settings.hr');
  return <Payroll data={await loadHr(m, session.user.id, (await searchParams).month)} siteUrl={env().PUBLIC_SITE_URL ?? null} />;
}
