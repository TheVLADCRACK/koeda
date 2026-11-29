import { HrView } from '@/components/hr/hr-view';
import { loadHr } from '@/lib/hr-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function HrPage() {
  const { session, m } = await requirePagePermission('settings.hr');
  return <HrView data={await loadHr(m, session.user.id)} />;
}
