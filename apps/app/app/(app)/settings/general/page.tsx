import { notFound } from 'next/navigation';
import { GeneralView } from '@/components/settings/general-view';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';

export default async function GeneralPage() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  if (!m.member.isOwner) notFound();
  const a = m.agency;
  return (
    <GeneralView
      agency={{
        name: a.name,
        city: a.city,
        countryCode: a.countryCode,
        currencyCode: a.currencyCode,
        timezone: a.timezone,
        orderPrefix: a.orderPrefix,
        deliveryHourStart: a.deliveryHourStart,
        deliveryHourEnd: a.deliveryHourEnd,
        statementReminderHour: a.statementReminderHour,
        waitAlertMinutes: a.waitAlertMinutes,
        orderSoundEnabled: a.orderSoundEnabled,
      }}
    />
  );
}
