import { schema } from '@koeda/db';
import { and, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Banner } from '@/components/form/fields';
import { PartnerOrders, PartnerOrderView } from '@/components/partner/orders';
import { inAgency } from '@/lib/membership';
import { loadPartnerOrder, loadPartnerOrders } from '@/lib/partner';
import { requirePartnerPage } from '@/lib/partner-page';

/** P-05 : détail d'une commande dans un tiroir, au-dessus de la liste (P-03) ; fermer revient à la liste. */
export default async function PartnerOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const [{ id }, { sent }] = await Promise.all([params, searchParams]);
  const { session, current } = await requirePartnerPage();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await loadPartnerOrder(current, session.user.id, id);
  if (!data) notFound();
  // Numéro de l'agence (propriétaire) pour « Appeler l'agence », lu hors de la portée partenaire.
  const phone = await inAgency(current.agencyId, session.user.id, async (tx) => {
    const [o] = await tx.select({ phone: schema.user.phone }).from(schema.members).innerJoin(schema.user, eq(schema.user.id, schema.members.userId)).where(and(eq(schema.members.agencyId, current.agencyId), eq(schema.members.isOwner, true)));
    return o?.phone ?? null;
  });
  const t = await getTranslations('partner.new');
  return (
    <>
      {sent && <Banner tone="ok">{t('sent', { agency: current.agency.name })}</Banner>}
      <PartnerOrders data={await loadPartnerOrders(current, session.user.id)} partner={current.partner.name} agency={current.agency.name} />
      <PartnerOrderView data={data} agency={{ name: current.agency.name, phone }} />
    </>
  );
}
