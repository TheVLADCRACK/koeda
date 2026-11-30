import { PartnerStock } from '@/components/partner/money';
import { localDate } from '@/lib/balances';
import { env } from '@/lib/env';
import { loadPartnerStock } from '@/lib/partner';
import { requirePartnerPage } from '@/lib/partner-page';

export default async function PartnerStockPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period } = await searchParams;
  const { session, current } = await requirePartnerPage();
  const p = period === 'week' || period === 'year' ? period : 'month';
  const data = await loadPartnerStock(current, session.user.id, p, localDate(new Date(), current.agency.timezone));
  return <PartnerStock data={data} partner={current.partner.name} agency={current.agency.name} stock={current.partner.stock} siteUrl={env().PUBLIC_SITE_URL ?? null} />;
}
