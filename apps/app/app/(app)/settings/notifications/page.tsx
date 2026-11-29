import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { NotificationSettings } from '@/components/settings/notification-settings';
import { currentSession } from '@/lib/auth-page';
import { env } from '@/lib/env';
import { getMembership, inAgency } from '@/lib/membership';

/** A-47 : préférences de chaque utilisateur. */
export default async function NotificationsPage() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const [row] = await inAgency(m.agency.id, session.user.id, (tx) => tx.select({ prefs: schema.notificationPrefs.prefs }).from(schema.notificationPrefs).where(eq(schema.notificationPrefs.userId, session.user.id)));
  return <NotificationSettings prefs={row?.prefs ?? {}} vapidKey={env().VAPID_PUBLIC_KEY ?? null} />;
}
