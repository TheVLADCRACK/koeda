import { uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';

/** Motifs livrés par défaut (CDC § 8.1.2), libellés traduits par leur clé ; « Autre » est toujours proposé à part. */
export const DEFAULT_REASONS = {
  cancel: ['by_customer', 'by_partner', 'input_error', 'postponed'],
  failure: ['unreachable', 'address_not_found', 'refused', 'no_money'],
} as const;

/** Crée les motifs par défaut de l'agence s'ils manquent (idempotent). */
export async function ensureDefaultReasons(tx: Tx, agencyId: string) {
  const rows = Object.entries(DEFAULT_REASONS).flatMap(([kind, keys]) =>
    keys.map((key, i) => ({ id: uuidv7(), agencyId, kind, defaultKey: key, position: i })),
  );
  await tx.insert(schema.reasons).values(rows).onConflictDoNothing();
}
