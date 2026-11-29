import { PartnerAgencies } from '@/components/partner/access';
import { requirePartnerPage } from '@/lib/partner-page';

export default async function PartnerAgenciesPage() {
  const { all, current } = await requirePartnerPage();
  return <PartnerAgencies agencies={all.map((a) => ({ id: a.agencyId, name: a.agency.name, city: a.agency.city, open: a.open, prefix: a.agency.orderPrefix }))} current={current.agencyId} />;
}
