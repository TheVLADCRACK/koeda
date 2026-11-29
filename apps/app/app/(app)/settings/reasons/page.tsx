import { ReasonsView } from '@/components/network/reasons-view';
import { listReasons } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function ReasonsPage() {
  const { session, m } = await requirePagePermission('settings.reasons');
  return <ReasonsView reasons={await listReasons(m, session.user.id)} />;
}
