import { getTranslations } from 'next-intl/server';
import { BillingView } from '@/components/billing/billing-view';
import { currentSession } from '@/lib/auth-page';
import { loadBilling } from '@/lib/billing';
import { env } from '@/lib/env';
import { getMembership } from '@/lib/membership';

/** A-38 : page réservée au propriétaire. */
export default async function BillingPage() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  if (!m.member.isOwner) return <p className="muted">{(await getTranslations('billing'))('reserved')}</p>;
  const data = await loadBilling(m.agency, session.user.id);
  return <BillingView data={data} agency={m.agency} appUrl={env().BETTER_AUTH_URL} siteUrl={env().PUBLIC_SITE_URL ?? null} />;
}
