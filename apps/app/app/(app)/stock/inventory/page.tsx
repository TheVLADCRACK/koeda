import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { Inventory } from '@/components/stock/inventory';
import { requirePagePermission } from '@/lib/page-guard';
import { loadInventory, loadStock } from '@/lib/stock-data';

/** Inventaire du jour ; `?partner=` : inventaire complet d'un partenaire (à sa demande). */
export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { session, m } = await requirePagePermission('stock.adjust');
  const id = z.uuid().safeParse((await searchParams).partner);
  const partner = id.success ? (await loadStock(m, session.user.id, id.data)).partner : null;
  const t = await getTranslations('stock');
  return <Inventory rows={await loadInventory(m, session.user.id, partner?.id)} title={partner ? t('fullInventory', { partner: partner.name }) : undefined} />;
}
