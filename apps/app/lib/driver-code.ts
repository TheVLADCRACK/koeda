import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, eq, isNull } from 'drizzle-orm';
import { env } from './env';

export const CODE_MINUTES = 10;

/** Empreinte HMAC liée au livreur : un code volé dans la base ne se rejoue pas, et 6 chiffres ne se retrouvent pas par force brute hors ligne. */
export const hashActivationCode = (driverId: string, code: string) =>
  createHmac('sha256', env().BETTER_AUTH_SECRET).update(`driver-code:${driverId}:${code}`).digest('hex');

export const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Nouveau code d'activation (CDC § 7.4) : 6 chiffres, 10 minutes, usage unique.
 * Les codes précédents encore valables sont remplacés ; seul le code en clair renvoyé ici est affiché, une fois.
 */
export async function issueActivationCode(tx: Tx, agencyId: string, driverId: string, userId: string) {
  const c = schema.driverActivationCodes;
  const now = new Date();
  await tx.update(c).set({ replacedAt: now }).where(and(eq(c.driverId, driverId), isNull(c.usedAt), isNull(c.replacedAt)));
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const expiresAt = new Date(now.getTime() + CODE_MINUTES * 60_000);
  await tx.insert(c).values({ id: uuidv7(), agencyId, driverId, codeHash: hashActivationCode(driverId, code), expiresAt, createdBy: userId });
  return { code, expiresAt: expiresAt.toISOString() };
}
