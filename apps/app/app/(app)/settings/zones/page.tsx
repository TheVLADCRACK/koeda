import { ZonesView } from '@/components/network/zones-view';
import { currencyDecimals, listZones } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function ZonesPage() {
  const { session, m } = await requirePagePermission('settings.zones');
  const [zones, decimals] = await Promise.all([listZones(m, session.user.id), currencyDecimals(m.agency.currencyCode)]);
  return <ZonesView zones={zones} money={{ currency: m.agency.currencyCode, decimals }} />;
}
