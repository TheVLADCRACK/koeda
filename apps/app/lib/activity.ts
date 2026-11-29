import { uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';

/**
 * Journal d'activité (CDC § 8.12), en ajout seulement : actions sensibles qui n'ont pas déjà leur historique
 * (équipe, permissions, sessions, réseau, paramètres, RH). Données minimales, sans mot de passe ni jeton.
 */
export function logActivity(tx: Tx, agencyId: string, actorId: string | null, kind: string, data: Record<string, unknown> = {}) {
  return tx.insert(schema.activityLog).values({ id: uuidv7(), agencyId, actorId, kind, data });
}

/** Variante après coup, hors transaction : un échec du journal ne fait jamais échouer l'action elle-même. */
export async function logAfter(r: { m: { agency: { id: string } }; session: { user: { id: string } } }, kind: string, data: Record<string, unknown> = {}) {
  const { inAgency } = await import('./membership');
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => logActivity(tx, r.m.agency.id, r.session.user.id, kind, data)).catch((error: unknown) =>
    console.error('Journal : action non enregistrée', kind, error),
  );
}
