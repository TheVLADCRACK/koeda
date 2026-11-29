// Intégration (lot 5) : la console lit les agences, jamais les données des clients finaux,
// n'écrit ni paiements ni factures, et son journal ne se modifie pas. L'application ne voit pas les comptes admin.
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const adminUrl = process.env.ADMIN_DATABASE_URL;
const appUrl = process.env.TEST_DATABASE_URL;
if (!adminUrl || !appUrl) throw new Error('ADMIN_DATABASE_URL ou TEST_DATABASE_URL manquant');
const admin = new pg.Pool({ connectionString: adminUrl, max: 1 });
const app = new pg.Pool({ connectionString: appUrl, max: 1 });
afterAll(() => Promise.all([admin.end(), app.end()]));

const denied = (p: pg.Pool, q: string) => expect(p.query(q)).rejects.toThrow(/permission denied|ajout seulement/);

describe('console', () => {
  it('lit toutes les agences sans contexte d’agence', async () => {
    const { rows } = await admin.query('select count(*)::int as n from app.agencies');
    const own = await admin.query('select count(*)::int as n from app.subscriptions');
    expect(rows[0].n).toBeGreaterThanOrEqual(0);
    expect(own.rows[0].n).toBeGreaterThanOrEqual(0);
  });

  it('ne voit ni les clients finaux ni les secrets', async () => {
    await denied(admin, 'select customer_phone from app.orders limit 1');
    await denied(admin, 'select place from app.orders limit 1');
    await denied(admin, 'select 1 from app.customer_flags limit 1');
    await denied(admin, 'select password from auth.account limit 1');
    await denied(admin, 'select token from auth.session limit 1');
  });

  it("n'écrit ni paiements, ni factures, ni commandes, et ne réécrit pas son journal", async () => {
    await denied(admin, `update app.subscription_payments set status = 'succeeded'`);
    await denied(admin, 'delete from app.invoices');
    await denied(admin, `update app.orders set status = 'delivered'`);
    await denied(admin, `update app.subscriptions set plan = 'business'`);
    await denied(admin, `update admin.audit_log set kind = 'x'`);
    await denied(admin, `update app.support_messages set body = 'x'`);
    await denied(admin, `delete from app.support_conversations`);
  });

  it("l'application ne lit pas les comptes de la console", async () => {
    await denied(app, 'select 1 from admin."user" limit 1');
    await denied(app, 'select 1 from admin.audit_log limit 1');
    await denied(app, 'insert into ops.suspensions (agency_id, reason) values (gen_random_uuid(), $$x$$)');
    await denied(app, `update ops.faq_entries set answer = '{}'`);
    await denied(app, 'select 1 from admin.saved_replies limit 1');
  });
});
