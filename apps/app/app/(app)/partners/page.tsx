import { can } from '@koeda/core';
import { PartnersList } from '@/components/network/partners-list';
import { partnerBalances } from '@/lib/balances';
import { inAgency } from '@/lib/membership';
import { currencyDecimals, listPartners, partnerStats } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function PartnersPage() {
  const { session, m, actor } = await requirePagePermission('partners.view');
  // Indicateurs réservés au droit « Statistiques et soldes » (CDC § 5.2).
  const stats = can(actor, 'partners.stats')
    ? {
        byPartner: await partnerStats(m, session.user.id),
        balances: Object.fromEntries(await inAgency(m.agency.id, session.user.id, (tx) => partnerBalances(tx, m.agency.id, undefined, undefined, m.agency.timezone))),
        currency: m.agency.currencyCode,
        decimals: await currencyDecimals(m.agency.currencyCode),
      }
    : null;
  return <PartnersList partners={await listPartners(m, session.user.id)} canEdit={can(actor, 'partners.edit')} stats={stats} />;
}
