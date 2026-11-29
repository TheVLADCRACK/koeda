import { uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { getDb } from './db';

/** Journal des actions de la console (ajout seulement). Une même `requestId` n'est enregistrée qu'une fois. */
export async function audit(actor: { id: string; name: string }, kind: string, agencyId: string | null, data: object, tx?: Tx, requestId?: string) {
  await (tx ?? getDb().db)
    .insert(schema.adminAudit)
    .values({ id: uuidv7(), actorId: actor.id, actorName: actor.name, kind, agencyId, data, requestId })
    .onConflictDoNothing();
}
