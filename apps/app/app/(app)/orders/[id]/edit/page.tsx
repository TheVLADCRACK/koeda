import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { OrderForm } from '@/components/orders/order-form';
import { loadOrderDraft } from '@/lib/order-draft';
import { loadOrderForm } from '@/lib/order-form-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, m } = await requirePagePermission('orders.edit');
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const found = await loadOrderDraft(m, session.user.id, id.data);
  if (!found || (found.status !== 'pending' && found.status !== 'in_progress')) notFound();
  const t = await getTranslations('orders');
  const data = await loadOrderForm(m, session.user.id);
  // L'heure déjà choisie reste proposée, même passée.
  const hour = found.draft.hour;
  if (hour !== null && !data.slots.includes(hour)) data.slots = [hour, ...data.slots].sort((a, b) => a - b);
  return (
    <>
      <div className="pgh">
        <div>
          <h1>{t('editTitle', { number: found.number })}</h1>
          <p className="sub">{t('editSubtitle')}</p>
        </div>
      </div>
      <OrderForm data={data} initial={found.draft} editId={id.data} />
    </>
  );
}
