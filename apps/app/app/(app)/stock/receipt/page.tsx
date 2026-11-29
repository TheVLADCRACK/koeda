import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ReceiptForm } from '@/components/stock/receipt-form';
import { env } from '@/lib/env';
import { inAgency } from '@/lib/membership';
import { requirePagePermission } from '@/lib/page-guard';
import { loadReceipt, loadStock, productLevels } from '@/lib/stock-data';

export default async function ReceiptPage({ searchParams }: { searchParams: Promise<{ partner?: string; receipt?: string }> }) {
  const { session, m } = await requirePagePermission('stock.receive');
  const sp = await searchParams;
  const { partner, partners } = await loadStock(m, session.user.id, sp.partner);
  if (!partner) notFound();
  const products = await inAgency(m.agency.id, session.user.id, (tx) => productLevels(tx, m.agency.id, [partner.id]));
  const id = z.uuid().safeParse(sp.receipt);
  const receipt = id.success ? await loadReceipt(m, session.user.id, id.data) : null;
  return (
    <ReceiptForm
      key={`${partner.id}-${receipt?.id ?? 'new'}`}
      partner={partner}
      partners={partners}
      products={products}
      receipt={receipt}
      preview={{ agency: m.agency.name, by: session.user.name, timezone: m.agency.timezone, siteUrl: env().PUBLIC_SITE_URL ?? null }}
    />
  );
}
