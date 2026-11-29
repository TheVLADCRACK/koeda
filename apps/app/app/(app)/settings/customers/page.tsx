import { can } from '@koeda/core';
import { FlagsView } from '@/components/orders/flags-view';
import { listFlags } from '@/lib/customers-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function CustomersPage() {
  const { session, m, actor } = await requirePagePermission('orders.view');
  return <FlagsView flags={await listFlags(m, session.user.id)} country={m.agency.countryCode} canEdit={can(actor, 'orders.edit')} />;
}
