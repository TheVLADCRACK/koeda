import { can, uuidv7, type Permission } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import en from '@koeda/i18n/messages/en.json';
import fr from '@koeda/i18n/messages/fr.json';
import { and, eq, inArray } from 'drizzle-orm';
import webpush from 'web-push';
import { env, hasPush } from './env';
import { inAgency } from './membership';

// Centre de notifications (CDC § 8.11.1) : une ligne par destinataire, texte traduit à l'affichage ;
// Web Push seulement si l'utilisateur l'a activé (préférence « navigateur » d'A-47).

export type NotificationKind = 'partner_order' | 'order_created' | 'partner_delivered' | 'partner_failed' | 'cash_gap' | 'support_reply' | 'subscription_paid' | 'subscription_failed' | 'driver_conflict';
/** Ligne de préférence (A-47) d'un type de notification. */
export const prefKey = (kind: string) => (kind.startsWith('subscription') ? 'subscription' : kind === 'order_created' ? 'partner_order' : kind);
type Data = Record<string, string | number>;

/** Membres de l'agence qui ont la permission (le propriétaire a tout). */
export async function membersWith(tx: Tx, agencyId: string, permission: Permission | 'owner') {
  const m = schema.members;
  const rows = await tx.select({ userId: m.userId, isOwner: m.isOwner, permissions: m.permissions }).from(m).where(eq(m.agencyId, agencyId));
  return rows.filter((r) => (permission === 'owner' ? r.isOwner : can({ isOwner: r.isOwner, permissions: r.permissions }, permission))).map((r) => r.userId);
}

/** Crée les notifications dans la transaction en cours (même sort que l'action qui les déclenche). */
export async function notify(tx: Tx, agencyId: string, userIds: string[], kind: NotificationKind, data: Data, link: string) {
  if (!userIds.length) return;
  await tx.insert(schema.notifications).values(userIds.map((userId) => ({ id: uuidv7(), agencyId, userId, kind, data, link })));
}

/** Texte d'une notification dans la langue du destinataire (mêmes messages que l'écran). */
export function notificationText(locale: string, kind: string, data: Data) {
  const n = (locale === 'en' ? en : fr).notif as Record<string, { title: string; text: string }>;
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? ''));
  const m = n[kind] ?? { title: 'Koeda', text: '' };
  return { title: fill(m.title), body: fill(m.text) };
}

/**
 * Web Push après validation de l'action, sans la ralentir : erreurs journalisées, abonnements expirés supprimés.
 * `actorId` sert au contexte RLS (lecture des abonnements de l'agence).
 */
export function pushTo(agencyId: string, actorId: string, userIds: string[], kind: NotificationKind, data: Data, link: string) {
  const e = env();
  if (!hasPush(e) || !userIds.length) return;
  void (async () => {
    const targets = await inAgency(agencyId, actorId, async (tx) => {
      const subs = await tx.select().from(schema.pushSubscriptions).where(and(eq(schema.pushSubscriptions.agencyId, agencyId), inArray(schema.pushSubscriptions.userId, userIds)));
      const prefs = await tx.select().from(schema.notificationPrefs).where(inArray(schema.notificationPrefs.userId, userIds));
      const locales = await tx.select({ id: schema.user.id, locale: schema.user.locale }).from(schema.user).where(inArray(schema.user.id, userIds));
      return subs
        .filter((s) => prefs.find((p) => p.userId === s.userId)?.prefs[prefKey(kind)]?.browser !== false)
        .map((s) => ({ ...s, locale: locales.find((l) => l.id === s.userId)?.locale ?? 'fr' }));
    });
    webpush.setVapidDetails(e.VAPID_SUBJECT!, e.VAPID_PUBLIC_KEY!, e.VAPID_PRIVATE_KEY!);
    const gone: string[] = [];
    await Promise.all(
      targets.map((s) =>
        webpush
          .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...notificationText(s.locale, kind, data), url: link, tag: kind }), { TTL: 3600, urgency: 'high' })
          .catch((error: { statusCode?: number }) => {
            if (error.statusCode === 404 || error.statusCode === 410) gone.push(s.id);
            else console.error(JSON.stringify({ level: 'error', message: 'envoi push échoué', status: error.statusCode }));
          }),
      ),
    );
    if (gone.length) await inAgency(agencyId, actorId, (tx) => tx.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.id, gone)));
  })().catch((error: unknown) => console.error(JSON.stringify({ level: 'error', message: 'push non envoyé', cause: String(error) })));
}

/** Espace partenaire (P-03, P-10) : commande livrée ou en échec → notification au compte du partenaire, dans la transaction. */
export async function notifyPartnerClosed(tx: Tx, agencyId: string, orderId: string, to: string) {
  if (to !== 'delivered' && to !== 'failed') return;
  const o = schema.orders;
  const [row] = await tx
    .select({ partnerId: o.partnerId, number: o.number, place: o.place, amount: o.amountToCollect, prefix: schema.agencies.orderPrefix })
    .from(o)
    .innerJoin(schema.agencies, eq(schema.agencies.id, o.agencyId))
    .where(and(eq(o.id, orderId), eq(o.agencyId, agencyId)));
  if (!row) return;
  const users = (await tx.select({ userId: schema.partnerLinks.userId }).from(schema.partnerLinks).where(and(eq(schema.partnerLinks.agencyId, agencyId), eq(schema.partnerLinks.partnerId, row.partnerId)))).map((x) => x.userId);
  const number = `${row.prefix}-${String(row.number).padStart(5, '0')}`;
  await notify(tx, agencyId, users, to === 'delivered' ? 'partner_delivered' : 'partner_failed', { number, place: row.place }, `/p/orders/${orderId}`);
}
