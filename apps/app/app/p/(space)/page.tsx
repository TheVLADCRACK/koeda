import { PartnerOrders } from '@/components/partner/orders';
import { loadPartnerOrders } from '@/lib/partner';
import { requirePartnerPage } from '@/lib/partner-page';

export default async function PartnerOrdersPage() {
  const { session, current } = await requirePartnerPage();
  return <PartnerOrders data={await loadPartnerOrders(current, session.user.id)} partner={current.partner.name} agency={current.agency.name} />;
}
