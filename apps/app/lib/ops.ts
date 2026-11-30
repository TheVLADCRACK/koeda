import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { getDb } from './db';

// Exploitation (schéma ops) : écrit par la console, lu ici. Aucune donnée personnelle.

export type MaintenanceScope = 'platform' | 'payments' | 'backoffice' | 'partner' | 'driver';
type Maintenance = { scope: MaintenanceScope; message: { fr: string; en: string }; endsAt: string | null };
let cached: { at: number; value: Maintenance[] } | undefined;

/** Maintenances en cours (toute la plateforme d'abord), relues au plus toutes les 15 s (le serveur reste léger). */
export async function currentMaintenances(): Promise<Maintenance[]> {
  if (cached && Date.now() - cached.at < 15_000) return cached.value;
  const m = schema.maintenance;
  const rows = await getDb()
    .db.select({ scope: m.scope, message: m.message, endsAt: m.endsAt })
    .from(m)
    .where(and(isNull(m.endedAt), lte(m.startsAt, new Date())))
    .orderBy(sql`${m.scope} = 'platform' desc`);
  const value = rows.map((r) => ({ ...r, endsAt: r.endsAt?.toISOString() ?? null }));
  cached = { at: Date.now(), value };
  return value;
}

/** Maintenance qui touche une partie (C-21) : la plateforme entière touche tout. */
export async function currentMaintenance(part: Exclude<MaintenanceScope, 'platform'> | 'any' = 'any'): Promise<Maintenance | null> {
  const all = await currentMaintenances();
  return all.find((x) => x.scope === 'platform' || part === 'any' || x.scope === part) ?? null;
}

/** Partie de l'application visée par une écriture de l'API. */
export function partOf(path: string): Exclude<MaintenanceScope, 'platform'> {
  if (path === '/api/billing/pay') return 'payments';
  if (path.startsWith('/api/p/') || path === '/api/p') return 'partner';
  if (path.startsWith('/api/driver/')) return 'driver';
  return 'backoffice';
}

export async function suspensionOf(agencyId: string) {
  const [row] = await getDb().db.select({ reason: schema.suspensions.reason }).from(schema.suspensions).where(eq(schema.suspensions.agencyId, agencyId));
  return row ?? null;
}

/**
 * Erreur inattendue regroupée par empreinte (message + route) : code KOE-XXXXX stable, montré à l'utilisateur.
 * Ne bloque jamais la réponse ; aucune donnée personnelle (message technique et route seulement).
 */
export async function reportError(e: { message: string; stack?: string; route: string; requestId: string; agencyId?: string | null }) {
  // Ni e-mail ni numéro (message, paramètres SQL de la pile) : aucune donnée personnelle dans la console.
  // Paramètres SQL (jetons, clés push, navigateur…) : jamais conservés, seule la requête reste.
  const scrub = (s: string) => s.replace(/\bparams: [\s\S]*?(?=\n\s+at |$)/g, 'params: [masqués]').replace(/[\w.+-]+@[\w-]+\.[\w.]+|%?\+?\d[\d\s]{7,}/g, '…');
  const message = scrub(e.message).slice(0, 500);
  const fingerprint = createHash('sha256').update(`${e.route.replace(/[0-9a-f-]{36}/g, ':id')}|${message.replace(/\d+/g, 'n')}`).digest('hex');
  const code = `KOE-${fingerprint.slice(0, 5).toUpperCase()}`;
  const g = schema.errorGroups;
  try {
    await getDb()
      .db.insert(g)
      .values({ id: uuidv7(), fingerprint, code, source: 'api', route: e.route.replace(/[0-9a-f-]{36}/g, ':id'), message, stack: e.stack ? scrub(e.stack).slice(0, 4000) : undefined, agencies: e.agencyId ? [e.agencyId] : [], lastRequestId: e.requestId })
      .onConflictDoUpdate({
        target: g.fingerprint,
        set: {
          count: sql`${g.count} + 1`,
          lastAt: new Date(),
          lastRequestId: e.requestId,
          // une erreur résolue qui revient est rouverte
          status: sql`case when ${g.status} = 'resolved' then 'new' else ${g.status} end`,
          agencies: e.agencyId ? sql`(select array(select distinct unnest(${g.agencies} || ${sql`array[${e.agencyId}]::uuid[]`})))` : g.agencies,
        },
      });
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', message: 'erreur non enregistrée', cause: String(error) }));
  }
  return code;
}
