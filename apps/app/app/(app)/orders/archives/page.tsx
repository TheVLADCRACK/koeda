import { can } from '@koeda/core';
import { Archives } from '@/components/orders/archives';
import { loadArchives, parseArchiveFilters } from '@/lib/archives-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { session, m, actor } = await requirePagePermission('orders.archives');
  const filters = parseArchiveFilters(await searchParams);
  const perms = {
    create: can(actor, 'orders.create'),
    edit: false,
    flag: can(actor, 'orders.edit'),
    dispute: can(actor, 'payouts.dispute'),
    cancel: false,
    assign: false,
    launch: false,
    close: false,
    correct: can(actor, 'orders.correct'),
  };
  return <Archives data={await loadArchives(m, session.user.id, filters)} filters={filters} perms={perms} />;
}
