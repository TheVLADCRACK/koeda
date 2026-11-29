import { localHour, remainingSlots } from '@koeda/core';
import { PartnerNewOrder } from '@/components/partner/new-order';
import { currencyDecimals } from '@/lib/network-data';
import { inPartner } from '@/lib/partner';
import { requirePartnerPage } from '@/lib/partner-page';
import { productLevels } from '@/lib/stock-data';

export default async function PartnerNewOrderPage() {
  const { session, current: c } = await requirePartnerPage();
  const products = c.partner.stock
    ? (await inPartner(c, session.user.id, (tx) => productLevels(tx, c.agencyId, [c.partnerId]))).filter((p) => !p.archived).map((p) => ({ id: p.id, name: p.name, variant: p.variant, available: p.available, defaultPrice: p.defaultPrice }))
    : null;
  const hour = localHour(new Date(), c.agency.timezone);
  return (
    <PartnerNewOrder
      agency={c.agency.name}
      currency={c.agency.currencyCode}
      decimals={await currencyDecimals(c.agency.currencyCode)}
      country={c.agency.countryCode}
      hours={remainingSlots(hour)}
      products={products}
      closed={hour >= 18 || hour < 7}
    />
  );
}
