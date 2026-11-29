import { PartnerMoney } from '@/components/partner/money';
import { loadPartnerMoney } from '@/lib/partner';
import { requirePartnerPage } from '@/lib/partner-page';

export default async function PartnerMoneyPage({ searchParams }: { searchParams: Promise<{ tab?: string; day?: string }> }) {
  const { tab, day } = await searchParams;
  const { session, current } = await requirePartnerPage();
  const data = await loadPartnerMoney(current, session.user.id, day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined);
  return <PartnerMoney data={data} partner={current.partner.name} tab={tab === 'past' || tab === 'transfers' ? tab : 'day'} />;
}
