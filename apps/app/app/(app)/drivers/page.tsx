import { can } from '@koeda/core';
import { DriversView } from '@/components/network/drivers-view';
import { loadCashDay } from '@/lib/cash-data';
import { env } from '@/lib/env';
import { listDrivers } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function DriversPage() {
  const { session, m, actor } = await requirePagePermission('drivers.view');
  // Reste à remettre : seulement avec le droit de voir la caisse.
  const cash = can(actor, 'cash.view') ? await loadCashDay(m, session.user.id) : null;
  return (
    <DriversView
      drivers={await listDrivers(m, session.user.id)}
      country={m.agency.countryCode}
      agency={m.agency.name}
      appUrl={env().PUBLIC_SITE_URL ? `${env().PUBLIC_SITE_URL!.replace(/\/$/, '')}/livreur` : null}
      cash={cash && { currency: cash.currency, decimals: cash.decimals, remaining: Object.fromEntries(cash.rows.map((r) => [r.driverId, r.remaining])) }}
      rights={{ edit: can(actor, 'drivers.edit'), suspend: can(actor, 'drivers.suspend'), code: can(actor, 'drivers.code') }}
    />
  );
}
