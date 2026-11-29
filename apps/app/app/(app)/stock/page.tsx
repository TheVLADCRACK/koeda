import { can } from '@koeda/core';
import { StockPartners } from '@/components/stock/stock-partners';
import { StockView } from '@/components/stock/stock-view';
import { requirePagePermission } from '@/lib/page-guard';
import { loadStock, loadStockPartners } from '@/lib/stock-data';

/** Stock : liste des partenaires d'abord (décision du 28/11), puis le stock du partenaire choisi (A-27). */
export default async function StockPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { session, m, actor } = await requirePagePermission('stock.view');
  const partner = (await searchParams).partner;
  if (!partner) return <StockPartners partners={await loadStockPartners(m, session.user.id)} timezone={m.agency.timezone} />;
  const data = await loadStock(m, session.user.id, partner);
  return <StockView data={data} rights={{ receive: can(actor, 'stock.receive'), adjust: can(actor, 'stock.adjust') }} />;
}
