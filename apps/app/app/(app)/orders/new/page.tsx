import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { CloseNewOrder } from '@/components/orders/close-new-order';
import { OrderForm } from '@/components/orders/order-form';
import { loadOrderDraft, type OrderDraft } from '@/lib/order-draft';
import { loadOrderForm } from '@/lib/order-form-data';
import { requirePagePermission } from '@/lib/page-guard';

/** Nouvelle commande (A-15) ; `?from=<id>&as=duplicate|return` préremplit la fiche depuis le menu ⋯ du pipeline. */
export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ from?: string; as?: string }> }) {
  const { session, m } = await requirePagePermission('orders.create');
  const t = await getTranslations('orders');
  const sp = await searchParams;
  const from = z.uuid().safeParse(sp.from);
  const as = sp.as === 'return' ? 'return' : 'duplicate';
  const source = from.success ? await loadOrderDraft(m, session.user.id, from.data) : null;
  let initial: OrderDraft | undefined;
  if (source) {
    // Dupliquer : même fiche sans heure (créneau du jour). Retour : rien à collecter, colis à reprendre (CDC § 8.4.2).
    initial =
      as === 'return'
        ? { ...source.draft, type: 'return', amount: '0', shipmentCost: '', hour: null, note: [t('returnNote', { number: source.number }), source.draft.note].filter(Boolean).join(' · ').slice(0, 500) }
        : { ...source.draft, hour: null };
  }
  return (
    <OrderForm
      data={await loadOrderForm(m, session.user.id)}
      initial={initial}
      relaunchOf={source && as === 'duplicate' && from.success ? from.data : undefined}
      header={{
        crumb: `${t('crumbOrders')} / ${t('crumbPipeline')}`,
        title: source ? t(as === 'return' ? 'returnTitle' : 'duplicateTitle', { number: source.number }) : t('newTitle'),
        sub: source ? t('prefillSubtitle') : t('newSubtitle'),
        close: <CloseNewOrder />,
      }}
    />
  );
}
