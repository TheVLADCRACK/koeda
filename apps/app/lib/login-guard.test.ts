// Intégration : blocage 15 minutes après 5 échecs, par compte et par adresse IP (CDC § 7.1).
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { getDb } from './db';
import { clearFailures, lockedUntil, recordFailure } from './login-guard';

const email = `garde-${randomUUID()}@koeda.test`;
const ip = `test-${randomUUID()}`;

afterAll(async () => {
  await getDb().pool.query('delete from auth.login_failures where key = any($1)', [[`email:${email}`, `ip:${ip}`]]);
  await getDb().pool.end();
});

describe('login-guard', () => {
  it('décompte les essais puis bloque au 5e échec', async () => {
    expect(await lockedUntil(email, ip)).toBeNull();
    expect(await recordFailure(email, ip)).toBe(4);
    expect(await recordFailure(email.toUpperCase(), ip)).toBe(3); // casse ignorée
    expect(await recordFailure(email, ip)).toBe(2);
    expect(await recordFailure(email, ip)).toBe(1);
    expect(await recordFailure(email, ip)).toBe(0);
    const until = await lockedUntil(email, ip);
    expect(until).toBeInstanceOf(Date);
    expect(until!.getTime() - Date.now()).toBeGreaterThan(14 * 60_000);
  });

  it("bloque aussi l'adresse IP pour un autre compte", async () => {
    expect(await lockedUntil(`autre-${email}`, ip)).not.toBeNull();
  });

  it("une connexion réussie ne lève pas un blocage en cours", async () => {
    await clearFailures(email);
    expect(await lockedUntil(email, `autre-${ip}`)).not.toBeNull();
  });
});
