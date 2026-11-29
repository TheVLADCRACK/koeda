import { localHour, normalizePlace, remainingSlots } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';
import { productLevels } from './stock-data';

export type OrderFormData = {
  country: string;
  currency: string;
  decimals: number;
  slots: number[];
  partners: { id: string; name: string; products: string[]; stock: boolean; catalogue: { id: string; label: string; price: number | null; available: number }[] }[]; // triés par activité sur 30 jours
  lastPartnerByProduct: Record<string, string>; // produit normalisé → partenaire le plus récent
  zonePlaces: { place: string; normalized: string; fee: number; zone: string }[];
  places: string[];
  drivers: { id: string; name: string }[];
};

/** Tout ce que la fiche de commande (A-15) propose, lu en une transaction sous RLS. */
export async function loadOrderForm(m: Membership, userId: string): Promise<OrderFormData> {
  const { partners: p, orders: o, orderItems: oi, zones: z, zonePlaces: zp, drivers: d } = schema;
  const agencyId = m.agency.id;
  const data = await inAgency(agencyId, userId, async (tx) => {
    const partners = await tx
      .select({ id: p.id, name: p.displayName, stock: p.stockEnabled, n: sql<number>`count(${o.id}) filter (where ${o.createdAt} > now() - interval '30 days')::int` })
      .from(p)
      .leftJoin(o, eq(o.partnerId, p.id))
      .where(and(eq(p.agencyId, agencyId), eq(p.status, 'active')))
      .groupBy(p.id)
      .orderBy(desc(sql`3`), p.displayName);
    // Produits déjà saisis (90 jours), du plus récent au plus ancien.
    const items = await tx
      .select({ partnerId: o.partnerId, label: oi.label, at: o.createdAt })
      .from(oi)
      .innerJoin(o, eq(o.id, oi.orderId))
      .where(and(eq(oi.agencyId, agencyId), gt(o.createdAt, sql`now() - interval '90 days'`)))
      .orderBy(desc(o.createdAt))
      .limit(2000);
    const zonePlaces = await tx
      .select({ place: zp.place, normalized: zp.normalized, fee: z.fee, zone: z.name })
      .from(zp)
      .innerJoin(z, eq(z.id, zp.zoneId))
      .where(eq(zp.agencyId, agencyId));
    const recentPlaces = await tx
      .selectDistinct({ place: o.place })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), gt(o.createdAt, sql`now() - interval '90 days'`)))
      .limit(300);
    const drivers = await tx
      .select({ id: d.id, name: d.name })
      .from(d)
      .where(and(eq(d.agencyId, agencyId), inArray(d.status, ['pending', 'active'])))
      .orderBy(d.name);
    const stockIds = partners.filter((x) => x.stock).map((x) => x.id);
    const levels = stockIds.length ? (await productLevels(tx, agencyId, stockIds)).filter((x) => !x.archived) : [];
    return { partners, items, zonePlaces, recentPlaces, drivers, levels };
  });

  const lastPartnerByProduct: Record<string, string> = {};
  const productsOf = new Map<string, Set<string>>();
  for (const it of data.items) {
    const key = normalizePlace(it.label);
    lastPartnerByProduct[key] ??= it.partnerId;
    if (!productsOf.has(it.partnerId)) productsOf.set(it.partnerId, new Set());
    productsOf.get(it.partnerId)!.add(it.label);
  }
  return {
    country: m.agency.countryCode,
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    slots: remainingSlots(localHour(new Date(), m.agency.timezone)),
    partners: data.partners.map((x) => ({
      id: x.id,
      name: x.name,
      products: [...(productsOf.get(x.id) ?? [])].slice(0, 50),
      stock: x.stock,
      catalogue: data.levels.filter((l) => l.partnerId === x.id).map((l) => ({ id: l.id, label: l.variant ? `${l.name} ${l.variant}` : l.name, price: l.defaultPrice, available: l.available })),
    })),
    lastPartnerByProduct,
    zonePlaces: data.zonePlaces,
    places: [...new Set([...data.zonePlaces.map((x) => x.place), ...data.recentPlaces.map((x) => x.place)])].sort(),
    drivers: data.drivers,
  };
}
