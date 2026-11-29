import { can } from '@koeda/core';
import { Pipeline } from '@/components/orders/pipeline';
import { requirePagePermission } from '@/lib/page-guard';
import { loadPipeline } from '@/lib/pipeline-data';

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { session, m, actor } = await requirePagePermission('orders.view');
  const perms = {
    create: can(actor, 'orders.create'),
    edit: can(actor, 'orders.edit'),
    flag: can(actor, 'orders.edit'),
    dispute: can(actor, 'payouts.dispute'),
    cancel: can(actor, 'orders.cancel'),
    assign: can(actor, 'orders.assign'),
    launch: can(actor, 'orders.launch'),
    close: can(actor, 'orders.close'),
    correct: can(actor, 'orders.correct'),
  };
  const { open } = await searchParams; // « Ouvrir » depuis un rappel : la clé remonte le pipeline sur cette commande
  return <Pipeline key={open} openId={open} data={await loadPipeline(m, session.user.id)} perms={perms} />;
}
